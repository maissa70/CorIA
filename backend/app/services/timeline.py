"""Chronologie unique du patient : conversations, issues d'orientation, demandes d'ECG, ECG, prédictions, symptômes."""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import (ChatSession, EcgRecord, EcgRequest, Prediction, SymptomEntry, TriageOutcome,
                           User)

ISSUES = {"benin": "Orientation : pas de signe d'alerte", "ecg_conseille": "Orientation : un ECG est conseillé",
          "urgence": "Orientation : urgence, appel du 190 conseillé"}
STATUTS = {"en_attente": "en attente", "recu": "reçu", "annule": "annulée"}
NOMS = {"NORM": "aucune anomalie majeure", "MI": "signes évocateurs d'infarctus", "STTC": "anomalies ST/T",
        "CD": "trouble de la conduction", "HYP": "hypertrophie"}


def _q(db: Session, model, user: User):
    return db.scalars(select(model).where(model.user_id == user.id))


def mesure(p: Prediction, cle: str) -> float | None:
    info = (p.mesures.get("mesures") or {}).get(cle) or {}
    return info.get("valeur") if info.get("statut") == "ok" else None


def resume_prediction(p: Prediction) -> str:
    anormales = [c for c in p.positifs if c != "NORM"]
    if not anormales:
        return "Aucune anomalie majeure repérée par le modèle (cela ne permet pas d'exclure un problème)."
    return "Le modèle a repéré : " + ", ".join(NOMS.get(c, c) for c in anormales) + " (pas un diagnostic)."


def evenements(db: Session, user: User) -> list[dict]:
    ev = []
    for s in _q(db, ChatSession, user):
        ev.append({"type": "conversation", "date": s.created_at, "titre": f"Consultation : {s.title}",
                   "lien": f"/espace/assistant/{s.id}", "urgence": s.urgence})
    for o in _q(db, TriageOutcome, user):
        ev.append({"type": "orientation", "date": o.created_at, "titre": ISSUES[o.issue], "issue": o.issue,
                   "lien": f"/espace/assistant/{o.session_id}" if o.session_id else None})
    for r in _q(db, EcgRequest, user):
        ev.append({"type": "demande_ecg", "date": r.updated_at, "titre": f"Demande d'ECG {STATUTS[r.statut]}",
                   "statut": r.statut, "lien": None})
    for p in _q(db, Prediction, user):
        ev.append({"type": "prediction", "date": p.created_at, "titre": "Résultat d'ECG",
                   "texte": resume_prediction(p), "alerte": any(c != "NORM" for c in p.positifs),
                   "lien": f"/espace/ecg/{p.id}"})
    for r in _q(db, EcgRecord, user):
        if r.qc_statut == "inexploitable":
            ev.append({"type": "ecg_inexploitable", "date": r.created_at,
                       "titre": "ECG importé : signal inexploitable, examen à refaire", "lien": None})
    for s in _q(db, SymptomEntry, user):
        ev.append({"type": "symptome", "date": s.created_at, "titre": f"Symptôme : {s.type} ({s.intensite}/10)",
                   "texte": ", ".join(s.contexte or []) + (f" — {s.note}" if s.note else ""), "lien": "/espace/journal"})
    ev.sort(key=lambda e: e["date"], reverse=True)
    for e in ev:
        e["date"] = e["date"].isoformat()
    return ev


def evolution(db: Session, user: User) -> list[dict]:
    preds = db.scalars(select(Prediction).where(Prediction.user_id == user.id).order_by(Prediction.created_at))
    return [{"prediction_id": p.id, "ecg_record_id": p.ecg_record_id, "date": p.created_at.isoformat(),
             "fc_bpm": mesure(p, "fc_bpm"), "qtc_bazett_ms": mesure(p, "qtc_bazett_ms"), "qrs_ms": mesure(p, "qrs_ms")}
            for p in preds]
