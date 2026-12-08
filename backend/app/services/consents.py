from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Consent, User

TYPES = {
    "donnees_sante": "Traitement de mes données de santé par CorIA (nécessaire pour utiliser le service)",
    "llm_externe": "Envoi de mes messages et d'un résumé anonyme de mes résultats au service d'IA externe Groq",
    "chat_contexte_ecg": "L'assistant peut lire le résumé de mon dernier ECG pour me l'expliquer",
}


def actif(db: Session, user: User, kind: str) -> bool:
    c = db.scalars(select(Consent).where(Consent.user_id == user.id, Consent.kind == kind)
                   .order_by(Consent.id.desc())).first()
    return bool(c and c.granted)


def etat(db: Session, user: User) -> list[dict]:
    return [{"kind": k, "libelle": v, "granted": actif(db, user, k)} for k, v in TYPES.items()]
