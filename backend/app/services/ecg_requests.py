"""Cycle de vie de la demande d'ECG : en_attente -> recu (ou annule par le patient).

- Une seule demande active par patient : une nouvelle orientation ECG met à jour l'existante.
- Jamais de demande quand l'issue est une urgence (on reste sur le message 190).
- Elle n'expire pas d'elle-même.
"""
from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.base import now
from app.db.models import ChatMessage, ChatSession, EcgRequest, TriageOutcome, User


def active(db: Session, user: User) -> EcgRequest | None:
    return db.scalars(select(EcgRequest).where(EcgRequest.user_id == user.id,
                                               EcgRequest.statut == "en_attente")
                      .order_by(EcgRequest.id.desc())).first()


def enregistrer_issue(db: Session, user: User, session: ChatSession, issue: str,
                      motif: str) -> tuple[TriageOutcome, EcgRequest | None]:
    """Enregistre l'issue d'orientation et, si un ECG est conseillé, crée ou met à jour la demande."""
    outcome = TriageOutcome(user_id=user.id, session_id=session.id, issue=issue, resume=motif[:500])
    db.add(outcome)
    db.flush()
    if issue != "ecg_conseille":
        return outcome, None
    req = active(db, user)
    if req is None:
        req = EcgRequest(user_id=user.id, statut="en_attente")
        db.add(req)
    req.session_id, req.outcome_id, req.motif = session.id, outcome.id, motif[:500]
    req.updated_at = now()
    db.flush()
    return outcome, req


def annuler(db: Session, user: User, req_id: int) -> EcgRequest | None:
    req = db.get(EcgRequest, req_id)
    if req is None or req.user_id != user.id or req.statut != "en_attente":
        return None
    req.statut, req.annulation_notifiee = "annule", False
    req.updated_at = now()
    return req


def rattacher(db: Session, user: User, ecg_record_id: int) -> EcgRequest | None:
    req = active(db, user)
    if req is None:
        return None
    req.statut, req.ecg_record_id = "recu", ecg_record_id
    req.updated_at = now()
    return req


def contexte_chat(db: Session, user: User) -> str:
    """Informations d'état transmises à l'assistant (demande en attente ou annulée)."""
    lignes = []
    req = active(db, user)
    if req is not None:
        lignes.append(f"Un ECG a été demandé au patient le {req.created_at:%d/%m/%Y} et il est "
                      "toujours en attente. Tu peux lui rappeler qu'il pourra l'importer.")
    annulee = db.scalars(select(EcgRequest).where(
        EcgRequest.user_id == user.id, EcgRequest.statut == "annule",
        EcgRequest.annulation_notifiee.is_(False)).order_by(EcgRequest.id.desc())).first()
    if annulee is not None:
        lignes.append(f"Le patient a indiqué ne pas pouvoir faire l'ECG demandé le "
                      f"{annulee.created_at:%d/%m/%Y} et a annulé la demande. Prends-en acte "
                      "avec bienveillance au début de ta réponse, sans le culpabiliser, et "
                      "propose une autre solution (en parler à son médecin).")
    return "\n".join(lignes)


def marquer_annulation_notifiee(db: Session, user: User) -> None:
    for r in db.scalars(select(EcgRequest).where(EcgRequest.user_id == user.id,
                                                 EcgRequest.statut == "annule",
                                                 EcgRequest.annulation_notifiee.is_(False))):
        r.annulation_notifiee = True


def message_reprise(db: Session, req: EcgRequest, texte: str) -> None:
    """La conversation d'origine reprend avec le contexte de l'ECG importé."""
    if req.session_id is None:
        return
    db.add(ChatMessage(session_id=req.session_id, role="assistant", content=texte, sources=[]))
    s = db.get(ChatSession, req.session_id)
    if s is not None:
        s.updated_at = now()


def as_dict(req: EcgRequest | None) -> dict | None:
    if req is None:
        return None
    return {"id": req.id, "statut": req.statut, "motif": req.motif, "session_id": req.session_id,
            "created_at": req.created_at.isoformat(), "updated_at": req.updated_at.isoformat(),
            "ecg_record_id": req.ecg_record_id}
