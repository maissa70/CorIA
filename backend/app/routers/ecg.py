from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.security import auditer, utilisateur_courant
from app.db.models import User
from app.db.session import get_db
from app.services import ecg_requests

router = APIRouter(prefix="/ecg", tags=["ecg"])


@router.get("/requests/active")
def demande_active(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    return {"demande": ecg_requests.as_dict(ecg_requests.active(db, user))}


@router.post("/requests/{rid}/cancel")
def annuler_demande(rid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    req = ecg_requests.annuler(db, user, rid)
    if req is None:
        raise HTTPException(404, "Demande d'ECG introuvable ou déjà traitée.")
    auditer(db, user.id, "ecg_request_cancel", f"request#{rid}")
    db.commit()
    return {"demande": ecg_requests.as_dict(req)}
