"""
ecg_preproc.py — Prétraitement ECG 12 dérivations du projet CorIA (PTB-XL, 100 Hz).
Ce module est utilisé À L'IDENTIQUE pour l'entraînement et pour l'inférence (chatbot) :
    load_ecg()        lecture WFDB (.hea/.dat), CSV (12 colonnes nommées) ou .npy
    harmonize()       ordre des dérivations, unités (mV), 100 Hz, 10 s (1000 points)
    filter_ecg()      passe-bande Butterworth ordre 3, 0,5-40 Hz, sosfiltfilt (même sos que le notebook)
    normalize()       z-score par dérivation avec norm_stats.json (calculé sur les folds 1-8)
    signal_qc()       contrôle qualité calculé sur le signal brut harmonisé
    compute_measures()mesures (FC, RR, PR, QRS, QT, QTc, axe) + repères des ondes avec neurokit2
    preprocess()      enchaîne tout -> (x normalisé (12,1000) float32, rapport_qc, x filtré en mV)
Uniquement PTB-XL (aucune dépendance à PTB-XL+). Les mesures sont calculées par nous (neurokit2).
Résolution temporelle : à 100 Hz, 1 point = 10 ms. Toute durée (PR, QRS, QT) est donc
quantifiée à ±10 ms par repère, soit jusqu'à ±20 ms sur une durée (deux repères).
C'est critique pour le QRS (normal 80-110 ms : l'erreur relative peut atteindre 20 %)
et pour le PR ; c'est moins gênant pour le QT (~400 ms) et la FC.
"""
from __future__ import annotations
import json
import re
import warnings
from fractions import Fraction
from pathlib import Path
import numpy as np
from scipy.signal import butter, resample_poly, sosfiltfilt
# ----------------------------------------------------------------------------- constantes
LEADS = ["I", "II", "III", "AVR", "AVL", "AVF", "V1", "V2", "V3", "V4", "V5", "V6"]
FS = 100                    # fréquence cible (Hz)
DUREE_S = 10                # durée cible (s)
N_SAMPLES = FS * DUREE_S    # 1000 points
BANDE = (0.5, 40.0)         # passe-bande (Hz)
ORDRE = 3
# EXACTEMENT le même sos que dans le notebook : butter(3, [0.5, 40], btype="band", fs=100, output="sos")
SOS = butter(ORDRE, list(BANDE), btype="band", fs=FS, output="sos")
MODULE_DIR = Path(__file__).resolve().parent
NORM_STATS_PATH = MODULE_DIR / "norm_stats.json"
QC_SEUILS_PATH = MODULE_DIR / "qc_seuils.json"      # seuils QC ajustés sur les folds 1-8 (s'il existe)
# Seuils QC par défaut (documentés). Ils sont remplacés par qc_seuils.json une fois ajustés sur 1-8.
SEUILS_QC_DEFAUT = {
    "plate_std_mV": 0.01,        # écart-type du signal filtré < 0,01 mV -> dérivation plate
    "sat_run_min": 5,            # plateau = au moins 5 points identiques consécutifs (50 ms)
    "sat_frac_max": 0.02,        # > 2 % du signal en plateaux aux valeurs extrêmes -> saturation
    "amp_max_mV": 5.0,           # |x - médiane| > 5 mV -> amplitude aberrante
    "hf_ratio_max": 0.10,        # part de variance au-dessus de 40 Hz (brut) -> bruit
    "drift_ratio_max": 0.50,     # part de variance sous 0,5 Hz (brut) -> dérive de ligne de base
    "n_inexploitables_max": 3,   # > 3 dérivations inexploitables -> ECG inexploitable
    "n_leads_bruit_min": 1,      # nb min de dérivations bruitées pour lever le drapeau global "bruit"
    "n_leads_derive_min": 1,     # idem pour la dérive
}
# Plages physiologiques utilisées pour le statut "ok" / "non mesurable" des mesures
PLAGES = {
    "fc_bpm": (30, 200),
    "pr_ms": (80, 350),
    "qrs_ms": (50, 200),
    "qt_ms": (200, 700),
    "qtc_bazett_ms": (300, 600),
    "qtc_fridericia_ms": (300, 600),
}
# ----------------------------------------------------------------------------- noms des dérivations
_ALIAS = {"D1": "I", "DI": "I", "D2": "II", "DII": "II", "D3": "III", "DIII": "III",
          "LEADI": "I", "LEADII": "II", "LEADIII": "III"}
def canon_lead(name: str) -> str:
    """Nom canonique d'une dérivation, insensible à la casse : 'aVR' -> 'AVR', ' v1 ' -> 'V1'."""
    s = re.sub(r"[\s_\-\.]", "", str(name)).upper()
    s = s.removeprefix("LEAD") if s.removeprefix("LEAD") in LEADS else s
    return _ALIAS.get(s, s)
def _facteur_mV(unit) -> float:
    """Facteur multiplicatif pour convertir une unité vers le mV."""
    if unit is None:
        return 1.0
    u = str(unit).strip().lower().replace("μ", "u").replace("µ", "u")
    if u in ("", "mv", "millivolt", "millivolts", "nu"):   # 'NU' = non spécifié -> mV supposé
        return 1.0
    if u in ("uv", "microvolt", "microvolts"):
        return 1e-3
    if u in ("v", "volt", "volts"):
        return 1e3
    raise ValueError(f"Unité inconnue : {unit!r}")
# ----------------------------------------------------------------------------- lecture
def load_ecg(path, fs: float | None = None, units: str | None = None):
    """
    Lit un ECG et renvoie (signal (n_leads, L) float64, fs, noms des dérivations, unités).
    - WFDB : chemin vers .hea, .dat ou sans extension (ex. records100/00000/00001_lr).
    - CSV  : une colonne par dérivation (noms reconnus : I, II, III, aVR/AVR, ..., V6).
             fs déduit d'une colonne temps ('time', 'temps', 't', en secondes) sinon argument fs.
             Unités : argument `units`, sinon détection (p99 |x| > 20 -> µV).
    - NPY  : tableau (12, L) ou (L, 12) dans l'ordre LEADS. fs et unités par argument ou par un
             fichier JSON voisin de même nom ({"fs": 500, "leads": [...], "units": "uV"}).
    """
    p = Path(path)
    suf = p.suffix.lower()
    # --- WFDB
    if suf in (".hea", ".dat") or (suf not in (".csv", ".npy") and p.with_suffix(".hea").exists()) \
            or Path(str(p) + ".hea").exists():
        import wfdb
        base = str(p.with_suffix("")) if suf in (".hea", ".dat") else str(p)
        rec = wfdb.rdrecord(base)
        sig = np.asarray(rec.p_signal, dtype=np.float64).T          # (n_leads, L), unités physiques
        u = list(rec.units) if rec.units else ["mV"] * sig.shape[0]
        return sig, float(rec.fs), list(rec.sig_name), u
    # --- CSV
    if suf == ".csv":
        import pandas as pd
        df = pd.read_csv(p)
        tcol = next((c for c in df.columns if str(c).strip().lower() in ("time", "temps", "t", "time_s")), None)
        if tcol is not None:
            dt = np.median(np.diff(df[tcol].to_numpy(dtype=float)))
            fs_csv = float(round(1.0 / dt, 6))
            if fs is not None and abs(fs - fs_csv) > 1e-3:
                raise ValueError(f"fs argument ({fs}) incohérent avec la colonne temps ({fs_csv})")
            fs = fs_csv
        if fs is None:
            raise ValueError("CSV sans colonne temps : préciser fs=...")
        cols = [c for c in df.columns if canon_lead(c) in LEADS]
        if not cols:
            raise ValueError(f"Aucune colonne de dérivation reconnue dans {p.name} : {list(df.columns)}")
        sig = df[cols].to_numpy(dtype=np.float64).T
        if units is None:  # détection : un ECG en mV dépasse rarement 20 mV
            units = "uV" if np.nanpercentile(np.abs(sig), 99) > 20 else "mV"
        return sig, float(fs), [str(c) for c in cols], [units] * len(cols)
    # --- NPY
    if suf == ".npy":
        arr = np.load(p).astype(np.float64)
        side = p.with_suffix(".json")
        info = json.loads(side.read_text()) if side.exists() else {}
        fs = fs if fs is not None else info.get("fs")
        if fs is None:
            raise ValueError("Fichier .npy : préciser fs=... ou fournir un JSON voisin avec 'fs'")
        leads = info.get("leads", LEADS)
        units = units if units is not None else info.get("units", "mV")
        if arr.ndim != 2:
            raise ValueError(f"Tableau 2D attendu, reçu {arr.shape}")
        if arr.shape[0] != len(leads) and arr.shape[1] == len(leads):
            arr = arr.T                                                 # (L, 12) -> (12, L)
        assert arr.shape[0] == len(leads), (arr.shape, leads)
        return arr, float(fs), list(leads), [units] * len(leads)
    raise ValueError(f"Format non reconnu : {p}")
# ----------------------------------------------------------------------------- harmonisation
def harmonize(signal, fs, leads, units=None, target_fs: int = FS, n_samples: int = N_SAMPLES):
    """
    Remet le signal au format d'entraînement : (12, 1000) en mV, 100 Hz, ordre LEADS.
    - ordre des dérivations insensible à la casse ('aVR' = 'AVR') ;
    - conversion en mV (µV -> mV, V -> mV) ;
    - rééchantillonnage scipy.signal.resample_poly (aucun si fs == 100) ;
    - 10 s : recadrage centré si plus long, padding centré (valeur médiane de la dérivation) si plus court ;
    - dérivations absentes : reconstruites si possible (Einthoven/Goldberger à partir de I et II),
      sinon mises à 0 et signalées.
    Renvoie (x (12, n_samples) float64, rapport dict).
    """
    sig = np.asarray(signal, dtype=np.float64)
    assert sig.ndim == 2 and sig.shape[0] == len(leads), (sig.shape, len(leads))
    units = units if units is not None else ["mV"] * len(leads)
    if isinstance(units, str):
        units = [units] * len(leads)
    noms = [canon_lead(l) for l in leads]
    inconnues = [l for l, n in zip(leads, noms) if n not in LEADS]
    x = np.full((12, sig.shape[1]), np.nan)
    presentes = np.zeros(12, dtype=bool)
    conversions = {}
    for j, (n, u) in enumerate(zip(noms, units)):
        if n in LEADS and not presentes[LEADS.index(n)]:
            k = LEADS.index(n)
            f = _facteur_mV(u)
            x[k] = sig[j] * f
            presentes[k] = True
            if f != 1.0:
                conversions[n] = f"{u} -> mV (x{f:g})"
    # Reconstruction des dérivations des membres (relations exactes) si I et II existent
    reconstruites = []
    iI, iII, iIII, iAVR, iAVL, iAVF = range(6)
    if presentes[iI] and presentes[iII]:
        regles = {iIII: lambda: x[iII] - x[iI],
                  iAVR: lambda: -(x[iI] + x[iII]) / 2,
                  iAVL: lambda: x[iI] - x[iII] / 2,
                  iAVF: lambda: x[iII] - x[iI] / 2}
        for k, f in regles.items():
            if not presentes[k]:
                x[k] = f()
                reconstruites.append(LEADS[k])
    absentes = [LEADS[k] for k in range(12) if not presentes[k] and LEADS[k] not in reconstruites]
    for k in range(12):
        if np.all(np.isnan(x[k])):
            x[k] = 0.0
    # Rééchantillonnage
    reech = None
    if abs(fs - target_fs) > 1e-9:
        fr = Fraction(target_fs / fs).limit_denominator(1000)
        up, down = fr.numerator, fr.denominator
        x = np.nan_to_num(x)  # resample_poly ne gère pas les NaN (ils sont signalés par la QC avant)
        x = resample_poly(x, up, down, axis=-1)
        reech = f"{fs:g} Hz -> {target_fs} Hz (up={up}, down={down})"
    # Durée : recadrage centré ou padding centré
    L = x.shape[1]
    cadrage = None
    if L > n_samples:
        s = (L - n_samples) // 2
        x = x[:, s:s + n_samples]
        cadrage = f"recadrage centré {L} -> {n_samples} points"
    elif L < n_samples:
        av = (n_samples - L) // 2
        ap = n_samples - L - av
        med = np.nanmedian(x, axis=1, keepdims=True)
        x = np.concatenate([np.repeat(med, av, 1), x, np.repeat(med, ap, 1)], axis=1)
        cadrage = f"padding centré {L} -> {n_samples} points ({100 * (n_samples - L) / n_samples:.0f} % ajouté)"
    rapport = {
        "fs_origine": float(fs),
        "n_points_origine": int(sig.shape[1]),
        "duree_origine_s": round(sig.shape[1] / fs, 3),
        "derivations_absentes": absentes,
        "derivations_reconstruites": reconstruites,
        "colonnes_ignorees": inconnues,
        "conversions_unites": conversions,
        "reechantillonnage": reech,
        "cadrage": cadrage,
    }
    assert x.shape == (12, n_samples)
    return x, rapport
# ----------------------------------------------------------------------------- filtre et normalisation
def filter_ecg(x, fs: int = FS):
    """
    Passe-bande Butterworth ordre 3, 0,5-40 Hz, zéro-phase (sosfiltfilt).
    À 100 Hz on utilise EXACTEMENT le sos du notebook ; entrée castée en float32 comme dans le
    notebook (X était float32 avant filtrage) pour reproduire X_100hz.npy au bit près.
    Un autre fs (ex. 500 Hz pour la comparaison des mesures) utilise le même gabarit.
    """
    sos = SOS if fs == FS else butter(ORDRE, list(BANDE), btype="band", fs=fs, output="sos")
    x32 = np.nan_to_num(np.asarray(x, dtype=np.float32))
    return sosfiltfilt(sos, x32, axis=-1).astype(np.float32)
def load_norm_stats(path=None) -> dict:
    """Charge norm_stats.json et vérifie l'ordre des dérivations."""
    path = Path(path) if path is not None else NORM_STATS_PATH
    st = json.loads(Path(path).read_text())
    assert [canon_lead(l) for l in st["leads"]] == LEADS, st["leads"]
    assert st.get("sr", FS) == FS
    return st
def normalize(x_filt, stats: dict | None = None):
    """z-score par dérivation avec les moyennes/écarts-types du train (folds 1-8)."""
    stats = stats if stats is not None else load_norm_stats()
    mu = np.asarray(stats["mean"], dtype=np.float64)[:, None]
    sd = np.asarray(stats["std"], dtype=np.float64)[:, None]
    return ((np.asarray(x_filt, dtype=np.float64) - mu) / sd).astype(np.float32)
# ----------------------------------------------------------------------------- contrôle qualité
_SOS_HP40 = butter(4, 40.0, btype="high", fs=FS, output="sos")   # composante > 40 Hz
_SOS_LP05 = butter(2, 0.5, btype="low", fs=FS, output="sos")     # composante < 0,5 Hz
def charger_seuils_qc(path=None) -> dict:
    """Seuils QC : valeurs par défaut, remplacées par qc_seuils.json (ajusté sur folds 1-8) s'il existe."""
    s = dict(SEUILS_QC_DEFAUT)
    path = Path(path) if path is not None else QC_SEUILS_PATH
    if path.exists():
        s.update(json.loads(path.read_text()).get("seuils", {}))
    return s
def _frac_plateaux_extremes(v, run_min):
    """Part des points appartenant à des plateaux (>= run_min valeurs identiques consécutives)
    situés aux valeurs extrêmes du signal (signature d'une saturation de l'amplificateur). Vectorisé."""
    L = len(v)
    if L < run_min:
        return 0.0
    vmin, vmax = np.min(v), np.max(v)
    tol = 1e-3 * max(vmax - vmin, 1e-9)
    debuts = np.flatnonzero(np.r_[True, np.abs(np.diff(v)) > 1e-9])   # début de chaque séquence constante
    longueurs = np.diff(np.r_[debuts, L])
    ext = (np.abs(v[debuts] - vmax) <= tol) | (np.abs(v[debuts] - vmin) <= tol)
    return float(longueurs[(longueurs >= run_min) & ext].sum() / L)
def qc_metrics(x_raw_mV) -> dict:
    """
    Métriques QC continues par dérivation sur le signal BRUT harmonisé (12, 1000) à 100 Hz, en mV.
    Renvoie un dict de tableaux (12,) : n_nonfinite, std_filt_mV, frac_sat, amp_max_mV, hf_ratio, drift_ratio.
    """
    x = np.asarray(x_raw_mV, dtype=np.float64)
    assert x.shape == (12, N_SAMPLES), x.shape
    nonfinite = (~np.isfinite(x)).sum(axis=1)
    xc = np.where(np.isfinite(x), x, 0.0)
    xc = xc - np.median(xc, axis=1, keepdims=True)
    var = xc.var(axis=1) + 1e-12
    hf = sosfiltfilt(_SOS_HP40, xc, axis=-1)
    lf = sosfiltfilt(_SOS_LP05, xc, axis=-1)
    xf = sosfiltfilt(SOS, xc, axis=-1)
    return {
        "n_nonfinite": nonfinite.astype(np.int32),
        "std_filt_mV": xf.std(axis=1),
        "frac_sat": np.array([_frac_plateaux_extremes(xc[k], SEUILS_QC_DEFAUT["sat_run_min"]) for k in range(12)]),
        "amp_max_mV": np.abs(xc).max(axis=1),
        "hf_ratio": hf.var(axis=1) / var,
        "drift_ratio": lf.var(axis=1) / var,
    }
def qc_status(m: dict, seuils: dict | None = None) -> dict:
    """Applique les seuils aux métriques de qc_metrics() et produit le rapport QC (dict JSON-sérialisable)."""
    s = seuils if seuils is not None else charger_seuils_qc()
    flags = {
        "non_fini": m["n_nonfinite"] > 0,
        "plate": m["std_filt_mV"] < s["plate_std_mV"],
        "saturation": m["frac_sat"] > s["sat_frac_max"],
        "amplitude": m["amp_max_mV"] > s["amp_max_mV"],
        "bruit_hf": m["hf_ratio"] > s["hf_ratio_max"],
        "derive": m["drift_ratio"] > s["drift_ratio_max"],
    }
    inexpl = flags["non_fini"] | flags["plate"] | flags["saturation"]
    averif = flags["amplitude"] | flags["bruit_hf"] | flags["derive"]
    derivs = {}
    for k, lead in enumerate(LEADS):
        statut = "inexploitable" if inexpl[k] else ("à vérifier" if averif[k] else "ok")
        derivs[lead] = {**{c: float(m[c][k]) for c in m}, **{f: bool(flags[f][k]) for f in flags},
                        "statut": statut}
    n_inex = int(inexpl.sum())
    # Drapeaux globaux : bruit et dérive exigent au moins k dérivations (k ajusté sur les folds 1-8)
    globaux = {
        "bruit": bool(flags["bruit_hf"].sum() >= s["n_leads_bruit_min"]),
        "derive": bool(flags["derive"].sum() >= s["n_leads_derive_min"]),
        "electrodes": bool((flags["plate"] | flags["saturation"] | flags["amplitude"]).any()),
        "non_fini": bool(flags["non_fini"].any()),
    }
    if n_inex > s["n_inexploitables_max"]:
        statut = "inexploitable"
    elif n_inex > 0 or globaux["bruit"] or globaux["derive"] or flags["amplitude"].any():
        statut = "à vérifier"
    else:
        statut = "ok"
    # score de qualité pour choisir la meilleure dérivation (plus haut = meilleur)
    score = np.where(inexpl, -np.inf, 1.0 - m["hf_ratio"] - m["drift_ratio"] - 0.5 * averif)
    return {"statut": statut, "n_inexploitables": n_inex, "drapeaux": globaux,
            "derivations": derivs, "score_derivation": {l: float(v) for l, v in zip(LEADS, score)},
            "seuils": s}
def signal_qc(x_raw_mV, seuils: dict | None = None) -> dict:
    """
    Contrôle qualité calculé sur le signal (brut harmonisé, 100 Hz, mV).
    Par dérivation : NaN/inf, plate (std filtré < 0,01 mV), saturation (plateaux aux extrêmes),
    amplitude aberrante (|x| > 5 mV), bruit (part de variance > 40 Hz), dérive (part de variance < 0,5 Hz).
    Statut global : "inexploitable" si > n_inexploitables_max dérivations inexploitables ; "à vérifier" si une
    dérivation est inexploitable, si le bruit ou la dérive touchent >= k dérivations, ou si une amplitude est
    aberrante ; "ok" sinon (seuils dans rapport["seuils"]).
    """
    return qc_status(qc_metrics(x_raw_mV), seuils)
def qc_to_row(qc: dict) -> dict:
    """Aplatit un rapport QC en une ligne (pour qc_signal.parquet)."""
    row = {"qc_statut": qc["statut"], "qc_n_inexploitables": qc["n_inexploitables"]}
    row.update({f"qc_{k}": v for k, v in qc["drapeaux"].items()})
    for lead, d in qc["derivations"].items():
        for k, v in d.items():
            row[f"{lead}_{k}"] = v
    return row
# ----------------------------------------------------------------------------- mesures (neurokit2)
_CLES_ONDES = {
    "R_pic": "ECG_R_Peaks", "P_debut": "ECG_P_Onsets", "P_pic": "ECG_P_Peaks", "P_fin": "ECG_P_Offsets",
    "QRS_debut": "ECG_R_Onsets", "QRS_fin": "ECG_R_Offsets", "T_pic": "ECG_T_Peaks", "T_fin": "ECG_T_Offsets",
}
def _mesure_vide(fs, raison):
    noms = ["fc_bpm", "rr_std_ms", "rr_cv", "pr_ms", "qrs_ms", "qt_ms",
            "qtc_bazett_ms", "qtc_fridericia_ms", "axe_qrs_deg"]
    out = {n: np.nan for n in noms}
    out.update({"derivation_utilisee": None, "n_battements": 0, "resolution_ms": 1000.0 / fs,
                "statut": {n: "non mesurable" for n in noms}, "reperes_s": {}, "erreur": raison})
    return out
def compute_measures(x_mV, fs: int = FS, qc: dict | None = None, min_battements: int = 3,
                     lead: str | None = None) -> dict:
    """
    Mesures ECG avec neurokit2, sur le signal FILTRÉ en mV (12, L).
    1) dérivation : II, sauf si la QC la rejette -> meilleure dérivation selon le score QC ;
    2) nk.ecg_clean -> nk.ecg_peaks (pics R) -> nk.ecg_delineate(method="dwt") ;
    3) FC, écart-type et CV des RR, PR, QRS, QT, QTc (Bazett, Fridericia) = médianes sur les battements ;
       axe du QRS à partir de l'aire nette du QRS en I et aVF ;
    4) statut "ok" / "non mesurable" par mesure (non mesurable si trop peu de battements valides ou hors plage),
       repères des ondes en secondes.
    Résolution : 1000/fs ms par point (10 ms à 100 Hz).
    `lead` force la dérivation (ex. comparaison 100 Hz / 500 Hz sur la même dérivation).
    """
    import neurokit2 as nk
    x = np.asarray(x_mV, dtype=np.float64)
    lead_idx = LEADS.index("II")
    if qc is not None and qc["derivations"]["II"]["statut"] != "ok":
        scores = qc["score_derivation"]
        best = max(scores, key=scores.get)
        if np.isfinite(scores[best]) and scores[best] > scores["II"]:
            lead_idx = LEADS.index(best)
    if lead is not None:
        lead_idx = LEADS.index(canon_lead(lead))
    lead = LEADS[lead_idx]
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore")
            clean = nk.ecg_clean(x[lead_idx], sampling_rate=fs, method="neurokit")
            _, info = nk.ecg_peaks(clean, sampling_rate=fs, method="neurokit")
            rpk = np.asarray(info["ECG_R_Peaks"], dtype=int)
            if len(rpk) < min_battements:
                return _mesure_vide(fs, f"{len(rpk)} pics R détectés") | {"derivation_utilisee": lead}
            _, waves = nk.ecg_delineate(clean, rpk, sampling_rate=fs, method="dwt")
    except Exception as e:  # signal trop dégradé pour neurokit2
        return _mesure_vide(fs, f"neurokit2 : {type(e).__name__}: {e}") | {"derivation_utilisee": lead}
    def arr(key):
        v = np.asarray(waves.get(key, [np.nan] * len(rpk)), dtype=float)
        return v if len(v) == len(rpk) else np.full(len(rpk), np.nan)
    p_on, p_pk, p_off = arr("ECG_P_Onsets"), arr("ECG_P_Peaks"), arr("ECG_P_Offsets")
    q_on, q_off = arr("ECG_R_Onsets"), arr("ECG_R_Offsets")
    t_pk, t_off = arr("ECG_T_Peaks"), arr("ECG_T_Offsets")
    ms = 1000.0 / fs
    rr = np.diff(rpk) * ms                                   # ms
    rr_med = float(np.median(rr)) if len(rr) else np.nan
    def med_valide(v, lo, hi):
        v = v[np.isfinite(v) & (v > 0)]
        v = v[(v >= lo) & (v <= hi)]                          # bornes larges anti-aberrations (par battement)
        ok = len(v) >= max(2, int(0.3 * len(rpk)))
        return (float(np.median(v)) if ok else np.nan), int(len(v))
    pr, n_pr = med_valide((q_on - p_on) * ms, 40, 500)
    qrs, n_qrs = med_valide((q_off - q_on) * ms, 20, 300)
    qt, n_qt = med_valide((t_off - q_on) * ms, 150, 800)
    rr_s = rr_med / 1000.0
    qtc_b = qt / np.sqrt(rr_s) if np.isfinite(qt) and rr_s > 0 else np.nan
    qtc_f = qt / np.cbrt(rr_s) if np.isfinite(qt) and rr_s > 0 else np.nan
    # Axe du QRS : aire nette (mV·s) du QRS en I et aVF, ligne de base = valeur au début du QRS
    aI = aF = 0.0
    n_ax = 0
    for on, off in zip(q_on, q_off):
        if np.isfinite(on) and np.isfinite(off) and off > on:
            a, b = int(on), int(off) + 1
            aI += np.sum(x[0, a:b] - x[0, a]) / fs
            aF += np.sum(x[5, a:b] - x[5, a]) / fs
            n_ax += 1
    axe = float(np.degrees(np.arctan2(aF, aI))) if n_ax >= 2 else np.nan
    res = {
        "derivation_utilisee": lead,
        "n_battements": int(len(rpk)),
        "fc_bpm": 60000.0 / rr_med if rr_med > 0 else np.nan,
        "rr_std_ms": float(np.std(rr, ddof=1)) if len(rr) >= 2 else np.nan,
        "rr_cv": float(np.std(rr, ddof=1) / np.mean(rr)) if len(rr) >= 2 else np.nan,
        "pr_ms": pr, "qrs_ms": qrs, "qt_ms": qt,
        "qtc_bazett_ms": qtc_b, "qtc_fridericia_ms": qtc_f,
        "axe_qrs_deg": axe,
        "n_valides": {"pr": n_pr, "qrs": n_qrs, "qt": n_qt},
        "resolution_ms": ms,
        "erreur": None,
    }
    statut = {}
    for k in ["fc_bpm", "rr_std_ms", "rr_cv", "pr_ms", "qrs_ms", "qt_ms",
              "qtc_bazett_ms", "qtc_fridericia_ms", "axe_qrs_deg"]:
        v = res[k]
        ok = np.isfinite(v)
        if ok and k in PLAGES:
            lo, hi = PLAGES[k]
            ok = lo <= v <= hi
        statut[k] = "ok" if ok else "non mesurable"
    res["statut"] = statut
    # Repères des ondes en secondes (None si non détecté) — servent à l'explication plus tard
    brut = {"R_pic": rpk.astype(float), "P_debut": p_on, "P_pic": p_pk, "P_fin": p_off,
            "QRS_debut": q_on, "QRS_fin": q_off, "T_pic": t_pk, "T_fin": t_off}
    res["reperes_s"] = {k: [round(float(v) / fs, 3) if np.isfinite(v) else None for v in vals]
                        for k, vals in brut.items()}
    return res
def measures_to_row(m: dict) -> dict:
    """Aplatit le résultat de compute_measures() en une ligne (pour features.parquet)."""
    cles = ["fc_bpm", "rr_std_ms", "rr_cv", "pr_ms", "qrs_ms", "qt_ms",
            "qtc_bazett_ms", "qtc_fridericia_ms", "axe_qrs_deg"]
    row = {k: m[k] for k in cles}
    row.update({f"statut_{k}": m["statut"][k] for k in cles})
    row.update({"derivation_utilisee": m["derivation_utilisee"], "n_battements": m["n_battements"],
                "erreur": m["erreur"], "reperes_json": json.dumps(m["reperes_s"])})
    return row
def measures_batch(Xb, metrics_b: dict | None = None, seuils: dict | None = None, fs: int = FS) -> list:
    """Mesures pour un lot d'ECG filtrés (n, 12, L). metrics_b : métriques QC du lot (tableaux (n, 12))
    pour choisir la dérivation comme à l'inférence. Utilisé avec joblib (une tâche par lot)."""
    s = seuils if seuils is not None else charger_seuils_qc()
    out = []
    for i in range(len(Xb)):
        qc = qc_status({k: v[i] for k, v in metrics_b.items()}, s) if metrics_b is not None else None
        out.append(measures_to_row(compute_measures(np.asarray(Xb[i]), fs, qc)))
    return out
# ----------------------------------------------------------------------------- pipeline complet
def preprocess(path, fs: float | None = None, units: str | None = None,
               norm_stats: dict | None = None, qc_seuils: dict | None = None):
    """
    Pipeline complet entraînement = inférence.
    Renvoie (x normalisé (12,1000) float32, rapport_qc dict, x filtré en mV (12,1000) float32).
    """
    sig, fs0, leads, u = load_ecg(path, fs=fs, units=units)
    nonfini_brut = int((~np.isfinite(sig)).sum())
    x_h, rap_h = harmonize(sig, fs0, leads, u)
    qc = signal_qc(x_h, qc_seuils)
    x_f = filter_ecg(x_h, FS)
    x_n = normalize(x_f, norm_stats)
    for lead in rap_h["derivations_absentes"]:          # une dérivation absente est inexploitable
        qc["derivations"][lead]["statut"] = "inexploitable"
    if rap_h["derivations_absentes"]:
        qc["statut"] = "inexploitable" if len(rap_h["derivations_absentes"]) > \
            qc["seuils"]["n_inexploitables_max"] else "à vérifier"
    rapport = {"fichier": str(path), "harmonisation": rap_h, "valeurs_non_finies_brutes": nonfini_brut, **qc}
    assert x_n.shape == (12, N_SAMPLES) and x_n.dtype == np.float32
    return x_n, rapport, x_f