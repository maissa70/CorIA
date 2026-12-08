"""Analyse d'un ECG importé : prétraitement, QC, prédiction, mesures, résumé, explication asynchrone.

Règle 1 : si le contrôle qualité est « inexploitable », aucune prédiction n'est stockée ni renvoyée.
"""
from __future__ import annotations

import logging
import math
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import EcgRecord, Prediction, User
from app.db.session import SessionLocal
from app.services import ecg_requests
from app.services import resultat_textes as T
from ml import wrapper

log = logging.getLogger("coria.inference")
_executor = ThreadPoolExecutor(max_workers=2, thread_name_prefix="coria-explain")

CONSIGNES_INEXPLOITABLE = (
    "Le signal est de trop mauvaise qualité pour être interprété : CorIA n'affiche donc aucun "
    "résultat. Ce n'est pas un résultat médical. Pour refaire l'examen : restez allongé(e) et "
    "immobile, détendu(e), sans parler ; vérifiez que les électrodes sont bien collées sur une "
    "peau propre et sèche ; enregistrez au moins 10 secondes sur les 12 dérivations ; puis "
    "importez le nouveau fichier numérique (CSV, WFDB ou NPY)."
)


class ErreurLecture(ValueError):
    pass


def chemin_fichier(rec: EcgRecord) -> Path:
    dossier = get_settings().storage_dir / "ecg" / str(rec.user_id)
    ext = {"csv": ".csv", "npy": ".npy", "wfdb": ".hea"}[rec.format]
    return dossier / f"{rec.stored_name}{ext}"


def pretraiter(chemin: Path, fs: float | None, unite: str | None):
    try:
        return wrapper.pretraiter(chemin, fs, unite)
    except (ValueError, AssertionError, KeyError, OSError, IndexError) as e:
        msg = str(e) if isinstance(e, ValueError) else type(e).__name__
        raise ErreurLecture(
            "Le fichier n'a pas pu être lu comme un ECG 12 dérivations. Vérifiez la fréquence "
            f"d'échantillonnage et l'unité, ou utilisez le CSV modèle. (Détail : {msg})") from e


def signal(rec: EcgRecord) -> tuple[np.ndarray, np.ndarray, dict]:
    """Recalcule (x_norm, x_mv, qc) depuis le fichier stocké (déterministe, ~10 ms)."""
    chemin = chemin_fichier(rec)
    fs = rec.fs
    if rec.format == "wfdb" or (rec.format == "csv" and _csv_avec_colonne_temps(chemin)):
        fs = None  # la fréquence vient de l'en-tête WFDB ou de la colonne temps
    unite = rec.unite if rec.format != "wfdb" else None  # WFDB : unités de l'en-tête
    x_norm, qc, x_mv = pretraiter(chemin, fs, unite)
    return x_norm, x_mv, qc


def _csv_avec_colonne_temps(chemin: Path) -> bool:
    with open(chemin, encoding="utf-8-sig", errors="replace") as f:
        entete = f.readline()
    sep = max((",", ";", "	"), key=entete.count)
    return any(c.strip().strip('"').lower() in ("time", "temps", "t", "time_s") for c in entete.split(sep))


def _niveau(info: dict) -> str:
    try:
        p, s = float(info.get("proba_calibree")), float(info.get("seuil"))
    except (TypeError, ValueError):
        return "limitée"
    if not (math.isfinite(p) and math.isfinite(s)):
        return "limitée"
    return "élevée" if p >= s + 0.25 else "moyenne" if p >= s + 0.10 else "limitée"


def _etat_qtc(cle: str, valeur: float | None, sexe: str | None) -> str:
    """Affichage seulement : seuil QTc selon le sexe du profil (450 ms homme, 460 ms femme)."""
    etat = T._etat_mesure(cle, valeur)
    if valeur is None or cle not in ("qtc_bazett_ms", "qtc_fridericia_ms") or sexe not in ("F", "M"):
        return etat
    seuil = 460 if sexe == "F" else 450
    return "dans la plage" if valeur < seuil else "au-dessus"


def construire_resume(prediction: dict, mesures: dict, qc: dict, explication: dict | None,
                      sexe: str | None, nom_modele: str) -> dict:
    """Résumé patient en langage simple (repris de _afficher_resume_patient) + entrée du rapport LLM."""
    positives = [c for c in T.CLASSES_ANORMALES if (prediction.get(c) or {}).get("positif")]
    norm = bool((prediction.get("NORM") or {}).get("positif"))
    doc = (explication or {})
    exps = doc.get("classes") or []
    classes = []
    for c in positives:
        entree = next((e for e in exps if e.get("classe") == c), {})
        mes = []
        for cle in T.MESURES_PAR_CLASSE[c]:
            info = (mesures.get("mesures") or {}).get(cle) or {}
            v = T._valeur_mesure(info)
            nom, unite, plage = T.DETAILS_MESURES[cle]
            mes.append({"cle": cle, "nom": nom, "valeur": v, "valeur_texte": T._formater_mesure(cle, v),
                        "unite": info.get("unite", unite), "reference": plage,
                        "etat": _etat_qtc(cle, v, sexe)})
        classes.append({"classe": c, "nom": T.NOMS_CLASSES[c], "explication": T.EXPLICATIONS[c],
                        "confiance": _niveau(prediction.get(c) or {}),
                        "derivations": entree.get("derivations") or [], "mesures": mes})
    if not positives:
        message = ("Aucune anomalie détectée par ce modèle, qui ne connaît que 5 catégories. "
                   "Un résultat NORM ne permet pas d'exclure un problème. Cela ne remplace pas un "
                   "avis médical.")
    elif norm:
        message = "Résultat ambigu : le modèle hésite entre normal et anormal. Un avis médical est nécessaire."
    else:
        message = ("Le modèle a repéré des éléments qui pourraient évoquer une anomalie. Ce n'est "
                   "pas un diagnostic : consultez un médecin rapidement.")
    toutes = []
    for cle, (nom, unite, plage) in T.DETAILS_MESURES.items():
        info = (mesures.get("mesures") or {}).get(cle) or {}
        v = T._valeur_mesure(info)
        toutes.append({"cle": cle, "nom": nom, "valeur": v, "valeur_texte": T._formater_mesure(cle, v),
                       "unite": info.get("unite", unite), "reference": plage,
                       "etat": _etat_qtc(cle, v, sexe)})
    rapport_llm = wrapper.module("rapport_llm")
    entree_llm = rapport_llm.construire_entree(
        {"qc": qc, "prediction": prediction, "nom_modele": nom_modele, "fs": 100},
        mesures, {"document": explication} if explication else None)
    qualite = qc.get("statut", "inconnu")
    return {
        "qualite": qualite,
        "qualite_message": ("Contrôle qualité : signal exploitable." if qualite == "ok" else
                            "La qualité du signal est limitée et le résultat est peu fiable."),
        "message": message, "ambigu": bool(norm and positives), "norm_positif": norm,
        "classes": classes, "mesures": toutes, "imprecision": T.TEXTE_IMPRECISION,
        "mention_derivations": ('Ces dérivations indiquent où le modèle a "regardé" dans le signal. '
                                "Ce n'est pas une localisation médicale."),
        "avertissement": ("Ce résultat est indicatif et ne remplace pas un avis médical. Consultez "
                          "un médecin, surtout si vous avez des symptômes. En cas de douleur "
                          "thoracique, de malaise ou d'essoufflement : appelez le 190."),
        "entree_llm": entree_llm,
    }


def message_reprise(resume: dict) -> str:
    noms = [c["nom"].lower() for c in resume["classes"]]
    if noms:
        detail = ("Le modèle a repéré des éléments qui pourraient évoquer : " + ", ".join(noms) +
                  ". Ce n'est pas un diagnostic : je vous conseille d'en parler rapidement à un médecin.")
    else:
        detail = ("Le modèle n'a pas repéré d'anomalie majeure parmi les 5 catégories qu'il connaît. "
                  "Un résultat normal ne permet pas d'exclure un problème : parlez-en à votre médecin.")
    return ("Vous avez importé l'ECG que je vous avais demandé ; voici ce qu'il montre. " + detail +
            " Vous pouvez ouvrir le résultat détaillé, ou me demander « Explique-moi mon résultat ». "
            "Si vous ressentez une douleur dans la poitrine, un malaise ou un essoufflement, appelez le 190.")


def analyser(db: Session, user: User, rec: EcgRecord, nom_modele: str) -> Prediction | None:
    """Renvoie la prédiction, ou None si le QC est inexploitable (rien n'est stocké)."""
    x_norm, x_mv, qc = signal(rec)
    rec.qc, rec.qc_statut = _json(qc), qc.get("statut", "inconnu")
    if rec.qc_statut == "inexploitable":
        return None
    brut = wrapper.predire(nom_modele, x_norm)
    try:
        mesures = wrapper.mesurer(x_mv, qc)
    except (ValueError, RuntimeError, ImportError) as e:
        mesures = {"mesures": {}, "erreur": f"Mesures indisponibles ({type(e).__name__})"}
    sexe = user.profile.sexe if user.profile else None
    resume = construire_resume(brut, mesures, qc, None, sexe, nom_modele)
    p = Prediction(user_id=user.id, ecg_record_id=rec.id, modele=nom_modele,
                   modele_version=wrapper.version_modele(nom_modele),
                   probabilites={c: v["proba_calibree"] for c, v in brut.items()},
                   seuils={c: v["seuil"] for c, v in brut.items()},
                   positifs=[c for c, v in brut.items() if v["positif"]],
                   brut=brut, mesures=_json(mesures), resume=_json(resume),
                   explication_statut="pending")
    db.add(p)
    db.flush()
    return p


def lancer_explication(prediction_id: int) -> None:
    if get_settings().explain_sync:
        _expliquer(prediction_id)
    else:
        _executor.submit(_expliquer, prediction_id)


def _expliquer(prediction_id: int) -> None:
    with SessionLocal() as db:
        p = db.get(Prediction, prediction_id)
        if p is None:
            return
        try:
            rec = db.get(EcgRecord, p.ecg_record_id)
            x_norm, x_mv, qc = signal(rec)
            doc = _json(wrapper.expliquer(p.modele, x_norm, x_mv))
            user = db.get(User, p.user_id)
            sexe = user.profile.sexe if user and user.profile else None
            p.explication, p.explication_statut = doc, "done"
            p.resume = _json(construire_resume(p.brut, p.mesures, qc, doc, sexe, p.modele))
        except Exception as e:  # pas de donnée de santé dans le journal
            log.warning("explication %s impossible : %s", prediction_id, type(e).__name__)
            p.explication_statut = "error"
        db.commit()


def marquer_explications_interrompues() -> None:
    """Au démarrage : les calculs interrompus par un arrêt du serveur passent en erreur."""
    with SessionLocal() as db:
        for p in db.scalars(select(Prediction).where(Prediction.explication_statut == "pending")):
            p.explication_statut = "error"
        db.commit()


def rattacher_demande(db: Session, user: User, rec: EcgRecord, p: Prediction) -> dict | None:
    req = ecg_requests.rattacher(db, user, rec.id)
    if req is None:
        return None
    rec.request_id = req.id
    ecg_requests.message_reprise(db, req, message_reprise(p.resume))
    return ecg_requests.as_dict(req)


def _json(obj):
    """Convertit numpy -> types JSON, NaN/inf -> None."""
    if isinstance(obj, dict):
        return {str(k): _json(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_json(v) for v in obj]
    if isinstance(obj, np.ndarray):
        return _json(obj.tolist())
    if isinstance(obj, (np.floating, float)):
        f = float(obj)
        return f if math.isfinite(f) else None
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, np.bool_):
        return bool(obj)
    return obj
