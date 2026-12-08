"""Mesures de phase 3 pour un ECG filtré en mV ou un fichier ECG."""
import math
import numpy as np
from ecg_preproc import compute_measures, preprocess

UNITES = {"fc_bpm":"bpm", "rr_std_ms":"ms", "rr_cv":"rapport",
          "pr_ms":"ms", "qrs_ms":"ms", "qt_ms":"ms", "qtc_bazett_ms":"ms",
          "qtc_fridericia_ms":"ms", "axe_qrs_deg":"degrés"}

def mesurer_ecg(x_mV, qc=None):
    """Le signal est déjà filtré et ordonné comme les 12 dérivations de CorIA."""
    x = np.asarray(x_mV, dtype=float)
    if x.shape != (12,1000):
        raise ValueError("Signal requis : 12 dérivations, 1000 points, 100 Hz")
    raison = None
    if qc and qc.get("statut") == "inexploitable":
        raison = "Contrôle qualité : signal inexploitable"
    elif not np.isfinite(x).all() or np.ptp(x,axis=1).max() == 0:
        raison = "Signal plat ou valeurs non finies"
    brut = {} if raison else compute_measures(x, fs=100, qc=qc)
    mesures = {}
    for cle, unite in UNITES.items():
        valeur = brut.get(cle)
        ok = brut.get("statut",{}).get(cle) == "ok" and valeur is not None and math.isfinite(valeur)
        mesures[cle] = {"valeur":float(valeur) if ok else None, "unite":unite,
                        "statut":"ok" if ok else "non mesurable"}
    controle = controle_qrs(x,brut,qc=qc)
    if controle["statut"] != "concordant":
        mesures["qrs_ms"].update(valeur=None,statut="non mesurable")
    return {"controle_qrs":controle, "frequence_hz":100, "resolution_ms":10, "derivation":brut.get("derivation_utilisee"),
            "battements":brut.get("n_battements",0), "mesures":mesures,
            "erreur":raison or brut.get("erreur"),
            "limite":"Un échantillon représente 10 ms. La précision des intervalles dépend aussi des repères détectés. Le coefficient de variation et l’écart-type décrivent la variabilité RR."}

def mesurer_fichier(path, **options):
    """Charge, harmonise et filtre une seule fois ; utilise le contrôle qualité du signal brut."""
    _, qc, mv = preprocess(path, **options)
    return {"qualite":qc["statut"], **mesurer_ecg(mv, qc)}

def controle_qrs(x,brut,fs=100,qc=None):
    """Garde-fou technique d'accord inter-dérivation, pas un seuil diagnostique."""
    ref=brut.get("derivation_utilisee") or "II"
    info={"statut":"à vérifier","derivation_primaire":ref,"resolution_ms":1000/fs}
    def durees(m):
        p=m.get("reperes_s",{})
        d=[]
        for a,r,b in zip(p.get("QRS_debut",[]),p.get("R_pic",[]),p.get("QRS_fin",[])):
            if None not in (a,r,b) and a<r<b:
                d.append((b-a)*1000)
        return np.array(d)
    if brut.get("statut",{}).get("qrs_ms")!="ok":
        return dict(info,motif="QRS primaire non mesurable")
    for alt in ("V5","I","V2","II"):
        if alt==ref or (qc and qc.get("derivations",{}).get(alt,{}).get("statut")=="inexploitable"):
            continue
        autre=compute_measures(x,fs=fs,lead=alt)
        a,b=durees(brut),durees(autre)
        if autre.get("statut",{}).get("qrs_ms")!="ok" or min(len(a),len(b))<3:
            continue
        ecart=abs(brut["qrs_ms"]-autre["qrs_ms"])
        dispersion=max(np.subtract(*np.percentile(a,[75,25])),np.subtract(*np.percentile(b,[75,25])))
        info.update(derivation_controle=alt,ecart_ms=float(ecart),dispersion_ms=float(dispersion),
                    battements_primaires=int(len(a)),battements_controle=int(len(b)))
        ok=ecart<=20.001 and dispersion<=30.001
        return dict(info,statut="concordant" if ok else "à vérifier",
                    motif="accord technique" if ok else "discordance inter-dérivation ou dispersion")
    return dict(info,motif="repères insuffisants sur les dérivations de contrôle")
