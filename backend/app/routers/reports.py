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


@router.get("/consultation.pdf")
def pdf_consultation(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> Response:
    from sqlalchemy import select

    from app.db.models import SymptomEntry, TriageOutcome
    from app.services import pdf_patient
    q = lambda m, n: list(db.scalars(select(m).where(m.user_id == user.id).order_by(m.id.desc()).limit(n)))  # noqa: E731
    contenu = pdf_patient.consultation(user, q(SymptomEntry, 10), q(TriageOutcome, 5), q(Prediction, 3))
    auditer(db, user.id, "pdf_consultation")
    db.commit()
    return _pdf(contenu, "preparer_ma_consultation_coria.pdf")


@router.get("/export.pdf")
def pdf_export(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> Response:
    from app.routers.patients import export_complet
    from app.services import pdf_patient
    auditer(db, user.id, "export_pdf")
    db.commit()
    return _pdf(pdf_patient.export_toutes_donnees(export_complet(db, user)), "mes_donnees_coria.pdf")


@router.get("/emergency")
def fiche_urgence(user: User = Depends(utilisateur_courant)) -> dict:
    """Fiche urgence : contacts, traitements et allergies, accessible en un geste."""
    p = user.profile
    return {"nom": user.display_name, "age": p.age if p else None, "sexe": p.sexe if p else None,
            "traitements": p.traitements if p else "", "allergies": p.allergies if p else "",
            "antecedents": p.antecedents if p else "",
            "contact_urgence_nom": p.contact_urgence_nom if p else "",
            "contact_urgence_tel": p.contact_urgence_tel if p else "", "numero_urgence": "190"}
