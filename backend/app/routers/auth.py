from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.ratelimit import limiter
from app.core.security import (auditer, effacer_cookies, hacher, poser_cookies, utilisateur_courant,
                               verifier, verifier_csrf)
from app.db.models import Consent, PatientProfile, User
from app.db.session import get_db
from app.services import ecg_requests

router = APIRouter(prefix="/auth", tags=["auth"])


class Inscription(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field("", max_length=80)
    consentement_donnees_sante: bool
    consentement_llm: bool = False


class Connexion(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


def profil_public(db: Session, user: User) -> dict:
    return {"id": user.id, "email": user.email, "display_name": user.display_name, "role": user.role,
            "demande_ecg": ecg_requests.as_dict(ecg_requests.active(db, user))}


@router.post("/register", dependencies=[Depends(limiter("register", 5, 60))])
def register(body: Inscription, response: Response, db: Session = Depends(get_db)) -> dict:
    if not body.consentement_donnees_sante:
        raise HTTPException(422, "Votre accord pour le traitement de vos données de santé est nécessaire pour créer un compte.")
    email = body.email.lower()
    if db.scalars(select(User).where(User.email == email)).first():
        raise HTTPException(409, "Un compte existe déjà avec cette adresse. Connectez-vous ou utilisez une autre adresse.")
    user = User(email=email, password_hash=hacher(body.password), display_name=body.display_name.strip())
    user.profile = PatientProfile()
    db.add(user)
    db.flush()
    db.add(Consent(user_id=user.id, kind="donnees_sante", granted=True))
    db.add(Consent(user_id=user.id, kind="llm_externe", granted=body.consentement_llm))
    auditer(db, user.id, "register")
    db.commit()
    poser_cookies(response, user.id)
    return profil_public(db, user)


@router.post("/login", dependencies=[Depends(limiter("login", 8, 60))])
def login(body: Connexion, response: Response, db: Session = Depends(get_db)) -> dict:
    user = db.scalars(select(User).where(User.email == body.email.lower())).first()
    if not verifier(user.password_hash if user else None, body.password):
        raise HTTPException(401, "Adresse e-mail ou mot de passe incorrect.")
    auditer(db, user.id, "login")
    db.commit()
    poser_cookies(response, user.id)
    return profil_public(db, user)


@router.post("/logout")
def logout(request: Request, response: Response) -> dict:
    verifier_csrf(request)
    effacer_cookies(response)
    return {"ok": True}


@router.get("/me")
def me(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    return profil_public(db, user)
