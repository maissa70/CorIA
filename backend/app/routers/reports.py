from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.core.security import auditer, utilisateur_courant
from app.db.models import EcgRecord, Prediction, User
from app.db.session import get_db
from app.services import inference
from app.services import resultat_textes as T

router = APIRouter(prefix="/reports", tags=["reports"])


def _pdf(contenu: bytes, nom: str) -> Response:
    return Response(contenu, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="{nom}"'})


@router.get("/predictions/{pid}.pdf")
def pdf_resultat(pid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> Response:
    p = db.get(Prediction, pid)
    if p is None or p.user_id != user.id:
        raise HTTPException(404, "Résultat introuvable.")
    rec = db.get(EcgRecord, p.ecg_record_id)
    try:
        _, x_mv, _ = inference.signal(rec)
    except inference.ErreurLecture:
        x_mv = None
    analysis = {"nom_modele": p.modele, "qc": rec.qc, "prediction": p.brut, "mesures": p.mesures,
                "rapport_llm": p.rapport_llm, "x_mv": x_mv}
    resume = {"frequence_hz": int(rec.fs or 100), "unite": "µV" if rec.unite == "uV" else "mV",
              "nom_patient": user.display_name,
              "classes": p.resume.get("classes", []),
              "derivations": {c["classe"]: c["derivations"] for c in p.resume.get("classes", [])}}
    contenu = T._generer_pdf(analysis, resume)
    auditer(db, user.id, "pdf_resultat", f"prediction#{pid}")
    db.commit()
    return _pdf(contenu, f"resultat_ecg_coria_{pid}.pdf")
