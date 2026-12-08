"""Mots de passe Argon2id, JWT en cookie httpOnly, protection CSRF (double submit)."""
from __future__ import annotations

import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
from fastapi import Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import AuditLog, User
from app.db.session import get_db

COOKIE_SESSION = "coria_session"
COOKIE_CSRF = "coria_csrf"
HEADER_CSRF = "X-CSRF-Token"
_ph = PasswordHasher()
# Hash factice : temps de réponse identique que l'e-mail existe ou non
_HASH_FACTICE = _ph.hash("mot-de-passe-factice-pour-temps-constant")


def hacher(mdp: str) -> str:
    return _ph.hash(mdp)


def verifier(hash_: str | None, mdp: str) -> bool:
    try:
        return _ph.verify(hash_ or _HASH_FACTICE, mdp) and hash_ is not None
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def creer_jeton(user_id: int) -> str:
    s = get_settings()
    exp = datetime.now(timezone.utc) + timedelta(minutes=s.jwt_ttl_minutes)
    return jwt.encode({"sub": str(user_id), "exp": exp}, s.secret_key, algorithm="HS256")


def poser_cookies(response: Response, user_id: int) -> str:
    s = get_settings()
    age = s.jwt_ttl_minutes * 60
    response.set_cookie(COOKIE_SESSION, creer_jeton(user_id), max_age=age, httponly=True,
                        secure=s.cookie_secure, samesite="lax", path="/")
    csrf = secrets.token_urlsafe(32)
    response.set_cookie(COOKIE_CSRF, csrf, max_age=age, httponly=False,
                        secure=s.cookie_secure, samesite="lax", path="/")
    return csrf


def effacer_cookies(response: Response) -> None:
    response.delete_cookie(COOKIE_SESSION, path="/")
    response.delete_cookie(COOKIE_CSRF, path="/")


def verifier_csrf(request: Request) -> None:
    """Toute requête qui modifie des données doit recopier le cookie CSRF dans l'en-tête."""
    if request.method in ("GET", "HEAD", "OPTIONS"):
        return
    cookie = request.cookies.get(COOKIE_CSRF)
    entete = request.headers.get(HEADER_CSRF)
    if not cookie or not entete or not hmac.compare_digest(cookie, entete):
        raise HTTPException(403, "Session expirée ou requête refusée. Rechargez la page puis réessayez.")


def utilisateur_courant(request: Request, db: Session = Depends(get_db)) -> User:
    jeton = request.cookies.get(COOKIE_SESSION)
    if not jeton:
        raise HTTPException(401, "Connectez-vous pour accéder à votre espace.")
    try:
        data = jwt.decode(jeton, get_settings().secret_key, algorithms=["HS256"])
        user = db.get(User, int(data["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        user = None
    if user is None:
        raise HTTPException(401, "Votre session a expiré. Reconnectez-vous.")
    verifier_csrf(request)
    return user


def ip_hash(request: Request) -> str:
    ip = request.client.host if request.client else "?"
    return hashlib.sha256(ip.encode()).hexdigest()[:16]


def auditer(db: Session, user_id: int | None, action: str, target: str = "") -> None:
    db.add(AuditLog(user_id=user_id, action=action, target=target))
