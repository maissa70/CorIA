from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import utilisateur_courant
from app.db.models import Prediction, SymptomEntry, TriageOutcome, User
from app.db.session import get_db
from app.services import ecg_requests, timeline

router = APIRouter(prefix="/history", tags=["history"])
CONTEXTES = {"effort", "repos", "stress", "cafe", "nuit", "apres_repas", "autre"}


class SymptomeIn(BaseModel):
    type: str = Field(min_length=1, max_length=40)
    intensite: int = Field(ge=1, le=10)
    contexte: list[str] = Field(default_factory=list, max_length=7)
    note: str = Field("", max_length=500)


def symptome_dict(s: SymptomEntry) -> dict:
    return {"id": s.id, "type": s.type, "intensite": s.intensite, "contexte": s.contexte, "note": s.note,
            "created_at": s.created_at.isoformat()}


@router.get("/timeline")
def chronologie(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> list[dict]:
    return timeline.evenements(db, user)


@router.get("/dashboard")
def tableau_de_bord(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    derniere = db.scalars(select(Prediction).where(Prediction.user_id == user.id)
                          .order_by(Prediction.id.desc())).first()
    issue = db.scalars(select(TriageOutcome).where(TriageOutcome.user_id == user.id)
                       .order_by(TriageOutcome.id.desc())).first()
    symptomes = db.scalars(select(SymptomEntry).where(SymptomEntry.user_id == user.id)
                           .order_by(SymptomEntry.id.desc()).limit(5))
    return {
        "demande_ecg": ecg_requests.as_dict(ecg_requests.active(db, user)),
        "dernier_etat": {"issue": issue.issue, "titre": timeline.ISSUES[issue.issue],
                         "date": issue.created_at.isoformat(), "session_id": issue.session_id} if issue else None,
        "derniere_prediction": {"id": derniere.id, "date": derniere.created_at.isoformat(),
                                "positifs": derniere.positifs, "texte": timeline.resume_prediction(derniere),
                                "message": derniere.resume.get("message")} if derniere else None,
        "evolution": timeline.evolution(db, user),
        "chronologie": timeline.evenements(db, user)[:6],
        "symptomes": [symptome_dict(s) for s in symptomes],
    }


@router.get("/symptoms")
def lister_symptomes(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> list[dict]:
    q = select(SymptomEntry).where(SymptomEntry.user_id == user.id).order_by(SymptomEntry.id.desc())
    return [symptome_dict(s) for s in db.scalars(q)]


@router.post("/symptoms")
def ajouter_symptome(body: SymptomeIn, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    ctx = [c for c in body.contexte if c in CONTEXTES]
    s = SymptomEntry(user_id=user.id, type=body.type.strip(), intensite=body.intensite, contexte=ctx, note=body.note.strip())
    db.add(s)
    db.commit()
    return symptome_dict(s)


@router.delete("/symptoms/{sid}")
def supprimer_symptome(sid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    s = db.get(SymptomEntry, sid)
    if s is None or s.user_id != user.id:
        raise HTTPException(404, "Entrée introuvable.")
    db.delete(s)
    db.commit()
    return {"ok": True}
