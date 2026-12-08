from __future__ import annotations

import shutil

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import auditer, effacer_cookies, utilisateur_courant
from app.db.models import (ChatSession, Consent, EcgRecord, EcgRequest, PatientProfile, Prediction,
                           SymptomEntry, TriageOutcome, User)
from app.db.session import get_db
from app.services import consents

router = APIRouter(prefix="/patients/me", tags=["patients"])


class ProfilIn(BaseModel):
    display_name: str = Field("", max_length=80)
    age: int | None = Field(None, ge=0, le=120)
    sexe: str | None = Field(None, pattern="^(F|M|autre)$")
    antecedents: str = Field("", max_length=2000)
    traitements: str = Field("", max_length=2000)
    allergies: str = Field("", max_length=2000)
    contact_urgence_nom: str = Field("", max_length=120)
    contact_urgence_tel: str = Field("", max_length=40)


class ConsentIn(BaseModel):
    kind: str = Field(pattern="^(donnees_sante|llm_externe|chat_contexte_ecg)$")
    granted: bool


class SuppressionIn(BaseModel):
    confirmation_email: str


CHAMPS = ("age", "sexe", "antecedents", "traitements", "allergies", "contact_urgence_nom",
          "contact_urgence_tel")


def profil_dict(user: User) -> dict:
    p = user.profile or PatientProfile()
    return {"display_name": user.display_name, "email": user.email,
            **{c: getattr(p, c) for c in CHAMPS}}


@router.get("/profile")
def lire_profil(user: User = Depends(utilisateur_courant)) -> dict:
    return profil_dict(user)


@router.put("/profile")
def maj_profil(body: ProfilIn, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    if user.profile is None:
        user.profile = PatientProfile()
    user.display_name = body.display_name.strip()
    for c in CHAMPS:
        setattr(user.profile, c, getattr(body, c))
    auditer(db, user.id, "profile_update")
    db.commit()
    return profil_dict(user)


@router.get("/consents")
def lire_consentements(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> list[dict]:
    return consents.etat(db, user)


@router.post("/consents")
def changer_consentement(body: ConsentIn, user: User = Depends(utilisateur_courant),
                         db: Session = Depends(get_db)) -> list[dict]:
    if body.kind == "donnees_sante" and not body.granted:
        raise HTTPException(422, "Ce consentement est nécessaire au service. Pour le retirer, "
                                 "supprimez votre compte (vos données seront effacées).")
    db.add(Consent(user_id=user.id, kind=body.kind, granted=body.granted))
    auditer(db, user.id, "consent", f"{body.kind}={body.granted}")
    db.commit()
    return consents.etat(db, user)


def _rows(db: Session, model, user: User) -> list:
    return list(db.scalars(select(model).where(model.user_id == user.id).order_by(model.id)))


def export_complet(db: Session, user: User) -> dict:
    def d(obj, exclure=()):
        return {c.name: (v.isoformat() if hasattr(v, "isoformat") else v)
                for c in obj.__table__.columns if c.name not in exclure
                for v in [getattr(obj, c.name)]}
    sessions = _rows(db, ChatSession, user)
    return {
        "format": "CorIA export v1",
        "compte": {"email": user.email, "display_name": user.display_name,
                   "created_at": user.created_at.isoformat()},
        "profil": profil_dict(user),
        "consentements": [d(c) for c in _rows(db, Consent, user)],
        "conversations": [{**d(s), "messages": [d(m) for m in s.messages]} for s in sessions],
        "issues_orientation": [d(o) for o in _rows(db, TriageOutcome, user)],
        "demandes_ecg": [d(r) for r in _rows(db, EcgRequest, user)],
        "ecg": [d(r, ("stored_name",)) for r in _rows(db, EcgRecord, user)],
        "predictions": [d(p) for p in _rows(db, Prediction, user)],
        "journal_symptomes": [d(s) for s in _rows(db, SymptomEntry, user)],
    }


@router.get("/export")
def exporter(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> Response:
    import json
    auditer(db, user.id, "export_json")
    db.commit()
    contenu = json.dumps(export_complet(db, user), ensure_ascii=False, indent=2)
    return Response(contenu, media_type="application/json",
                    headers={"Content-Disposition": 'attachment; filename="mes_donnees_coria.json"'})


@router.delete("")
def supprimer_compte(body: SuppressionIn, response: Response, user: User = Depends(utilisateur_courant),
                     db: Session = Depends(get_db)) -> dict:
    """Effacement réel : base + fichiers ECG. Seule une trace anonyme reste dans l'audit."""
    if body.confirmation_email.strip().lower() != user.email:
        raise HTTPException(422, "Pour confirmer, saisissez exactement votre adresse e-mail.")
    dossier = get_settings().storage_dir / "ecg" / str(user.id)
    uid = user.id
    for model in (Prediction, EcgRequest, EcgRecord, TriageOutcome, SymptomEntry, Consent):
        for row in _rows(db, model, user):
            db.delete(row)
        db.flush()  # ordre explicite : respecte les clés étrangères
    for s in _rows(db, ChatSession, user):
        db.delete(s)
    db.flush()
    db.delete(user)
    auditer(db, None, "account_deleted", f"user#{uid}")
    db.commit()
    shutil.rmtree(dossier, ignore_errors=True)
    effacer_cookies(response)
    return {"ok": True}
