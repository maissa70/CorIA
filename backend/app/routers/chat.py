from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.ratelimit import limiter
from app.core.security import utilisateur_courant
from app.db.base import now
from app.db.models import ChatMessage, ChatSession, Prediction, User
from app.db.session import get_db
from app.services import consents, ecg_requests
from app.services.chat import MESSAGE_ACCUEIL, MedicalChat, progression

router = APIRouter(prefix="/chat", tags=["chat"])


class MessageIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


def _session(db: Session, user: User, sid: int) -> ChatSession:
    s = db.get(ChatSession, sid)
    if s is None or s.user_id != user.id:  # 404 : ne révèle pas les sessions des autres
        raise HTTPException(404, "Conversation introuvable.")
    return s


def _msg(m: ChatMessage) -> dict:
    return {"id": m.id, "role": m.role, "content": m.content, "sources": m.sources or [],
            "created_at": m.created_at.isoformat()}


def _detail(db: Session, s: ChatSession) -> dict:
    users = [m.content for m in s.messages if m.role == "user"]
    return {"id": s.id, "title": s.title, "urgence": s.urgence, "created_at": s.created_at.isoformat(),
            "updated_at": s.updated_at.isoformat(), "messages": [_msg(m) for m in s.messages],
            "progression": progression(users)}


@router.get("/sessions")
def lister(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> list[dict]:
    q = select(ChatSession).where(ChatSession.user_id == user.id).order_by(ChatSession.updated_at.desc())
    return [{"id": s.id, "title": s.title, "urgence": s.urgence, "updated_at": s.updated_at.isoformat()}
            for s in db.scalars(q)]


@router.post("/sessions")
def creer(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    s = ChatSession(user_id=user.id)
    db.add(s)
    db.flush()
    db.add(ChatMessage(session_id=s.id, role="assistant", content=MESSAGE_ACCUEIL, sources=[]))
    db.commit()
    db.refresh(s)
    return _detail(db, s)


@router.get("/sessions/{sid}")
def lire(sid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    return _detail(db, _session(db, user, sid))


@router.delete("/sessions/{sid}")
def supprimer(sid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    db.delete(_session(db, user, sid))
    db.commit()
    return {"ok": True}


def _repondre(db: Session, user: User, s: ChatSession, message: str, resultat_ecg: str | None,
              contenu_affiche: str | None = None) -> dict:
    hist = [{"role": m.role, "content": m.content} for m in s.messages]
    chat = MedicalChat.from_history(hist, urgence=s.urgence, contexte=ecg_requests.contexte_chat(db, user),
                                    llm_autorise=consents.actif(db, user, "llm_externe"))
    r = chat.handle(message, resultat_ecg=resultat_ecg)
    db.add(ChatMessage(session_id=s.id, role="user", content=contenu_affiche or message, sources=[]))
    db.add(ChatMessage(session_id=s.id, role="assistant", content=r["reponse"], sources=r["sources"]))
    ecg_requests.marquer_annulation_notifiee(db, user)
    if s.title == "Nouvelle consultation":
        s.title = (contenu_affiche or message)[:60]
    s.urgence = chat.urgence
    s.updated_at = now()
    demande = None
    if r["issue"]:
        users = [m["content"] for m in chat.history if m["role"] == "user"]
        motif = users[0] if users else message
        _, req = ecg_requests.enregistrer_issue(db, user, s, r["issue"], motif)
        demande = ecg_requests.as_dict(req)
    db.commit()
    return {**r, "demande_ecg": demande or ecg_requests.as_dict(ecg_requests.active(db, user))}


@router.post("/sessions/{sid}/messages", dependencies=[Depends(limiter("chat", 20, 60))])
def envoyer(sid: int, body: MessageIn, user: User = Depends(utilisateur_courant),
            db: Session = Depends(get_db)) -> dict:
    return _repondre(db, user, _session(db, user, sid), body.message.strip(), None)


@router.post("/sessions/{sid}/explain-result", dependencies=[Depends(limiter("chat", 20, 60))])
def expliquer_resultat(sid: int, user: User = Depends(utilisateur_courant),
                       db: Session = Depends(get_db)) -> dict:
    """« Explique-moi mon résultat » : le résumé anonyme de la dernière prédiction est transmis."""
    s = _session(db, user, sid)
    if not consents.actif(db, user, "chat_contexte_ecg"):
        raise HTTPException(403, "Pour que CorIA explique votre résultat, autorisez d'abord le partage "
                                 "du résumé de votre ECG avec l'assistant (Profil > Consentements).")
    p = db.scalars(select(Prediction).where(Prediction.user_id == user.id)
                   .order_by(Prediction.id.desc())).first()
    if p is None:
        raise HTTPException(404, "Aucun résultat d'ECG à expliquer pour l'instant. Importez d'abord un ECG.")
    donnees = json.dumps(p.resume.get("entree_llm") or {}, ensure_ascii=False)
    return _repondre(db, user, s, "Explique-moi mon résultat d'ECG, s'il te plaît.", donnees,
                     "Explique-moi mon résultat")
