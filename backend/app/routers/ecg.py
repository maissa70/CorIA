from __future__ import annotations

import io

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.ratelimit import limiter
from app.core.security import auditer, utilisateur_courant
from app.db.models import EcgRecord, Prediction, User
from app.db.session import get_db
from app.services import consents, ecg_requests, files, inference, rapport
from ml import wrapper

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


@router.get("/models")
def modeles() -> dict:
    return {"modeles": wrapper.modeles_disponibles() or ["ResNet1D"], "defaut": "ResNet1D"}


@router.get("/template.csv")
def modele_csv() -> Response:
    """CSV modèle : 12 colonnes nommées, 1000 lignes (10 s à 100 Hz), en mV."""
    out = io.StringIO()
    out.write(",".join(wrapper.CLASSES and ["I", "II", "III", "AVR", "AVL", "AVF",
                                            "V1", "V2", "V3", "V4", "V5", "V6"]) + "\n")
    ligne = ",".join(["0"] * 12) + "\n"
    out.write(ligne * 1000)
    return Response(out.getvalue(), media_type="text/csv",
                    headers={"Content-Disposition": 'attachment; filename="modele_ecg_12_derivations_100hz.csv"'})


def _record(db: Session, user: User, rid: int) -> EcgRecord:
    r = db.get(EcgRecord, rid)
    if r is None or r.user_id != user.id:
        raise HTTPException(404, "ECG introuvable.")
    return r


def _prediction(db: Session, user: User, pid: int) -> Prediction:
    p = db.get(Prediction, pid)
    if p is None or p.user_id != user.id:
        raise HTTPException(404, "Résultat introuvable.")
    return p


def qc_derivations(qc: dict | None) -> dict | None:
    """Dérivations sans défaut au contrôle qualité (statut « ok ») sur le total contrôlé."""
    derivs = (qc or {}).get("derivations") or {}
    if not isinstance(derivs, dict) or not derivs:
        return None
    ok = sum(1 for d in derivs.values() if isinstance(d, dict) and d.get("statut") == "ok")
    return {"ok": ok, "total": len(derivs)}


def record_dict(r: EcgRecord, p: Prediction | None) -> dict:
    return {"id": r.id, "format": r.format, "fs": r.fs, "unite": r.unite, "qc_statut": r.qc_statut,
            "qc_derivations": qc_derivations(r.qc),
            "created_at": r.created_at.isoformat(), "request_id": r.request_id,
            "prediction_id": p.id if p else None,
            "positifs": p.positifs if p else [], "modele": p.modele if p else None}


def prediction_dict(p: Prediction) -> dict:
    return {"id": p.id, "ecg_record_id": p.ecg_record_id, "modele": p.modele,
            "modele_version": p.modele_version, "created_at": p.created_at.isoformat(),
            "probabilites": p.probabilites, "seuils": p.seuils, "positifs": p.positifs,
            "mesures": p.mesures, "resume": {k: v for k, v in p.resume.items() if k != "entree_llm"},
            "explication_statut": p.explication_statut, "rapport_llm": p.rapport_llm}


@router.post("/upload", dependencies=[Depends(limiter("upload", 10, 60))])
async def importer(fichiers: list[UploadFile] = File(...), fs: float | None = Form(100),
                   unite: str = Form("mV"), modele: str = Form("ResNet1D"),
                   user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    s = get_settings()
    if unite not in ("mV", "uV", "µV"):
        raise HTTPException(422, "Unité inconnue : choisissez mV ou µV.")
    unite = "uV" if unite in ("uV", "µV") else "mV"
    if modele not in s.artefacts:
        raise HTTPException(422, "Modèle inconnu.")
    if fs is not None and not 50 <= fs <= 5000:
        raise HTTPException(422, "Fréquence d'échantillonnage invalide : indiquez une valeur entre 50 et 5000 Hz.")
    max_octets = s.max_upload_mb * 1024 * 1024
    contenus = []
    for f in fichiers[:3]:
        data = await f.read(max_octets + 1)
        contenus.append((f.filename or "", data))
    try:
        valide = files.valider(contenus, max_octets)
    except files.FichierRefuse as e:
        auditer(db, user.id, "ecg_upload_refuse", e.detail[:100])
        db.commit()
        raise HTTPException(415, files.MESSAGE_REFUS) from e
    dossier = s.storage_dir / "ecg" / str(user.id)
    nom, chemin = files.stocker(valide, dossier)
    rec = EcgRecord(user_id=user.id, stored_name=nom, format=valide.format, sha256=valide.sha256,
                    fs=fs, unite=unite)
    db.add(rec)
    db.flush()
    try:
        p = inference.analyser(db, user, rec, modele)
    except inference.ErreurLecture as e:
        db.rollback()
        for c in dossier.glob(f"{nom}.*"):
            c.unlink(missing_ok=True)
        raise HTTPException(422, str(e)) from e
    demande = None
    if p is not None:
        demande = inference.rattacher_demande(db, user, rec, p)
    auditer(db, user.id, "ecg_upload", f"record#{rec.id}")
    db.commit()
    if p is None:
        return {"record": record_dict(rec, None), "prediction": None, "qc": rec.qc,
                "inexploitable": True, "consignes": inference.CONSIGNES_INEXPLOITABLE,
                "demande_ecg": ecg_requests.as_dict(ecg_requests.active(db, user))}
    inference.lancer_explication(p.id)
    db.refresh(p)
    return {"record": record_dict(rec, p), "prediction": prediction_dict(p), "qc": rec.qc,
            "inexploitable": False, "demande_ecg": demande}


@router.get("/records")
def lister(user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> list[dict]:
    recs = db.scalars(select(EcgRecord).where(EcgRecord.user_id == user.id).order_by(EcgRecord.id.desc()))
    out = []
    for r in recs:
        p = db.scalars(select(Prediction).where(Prediction.ecg_record_id == r.id)).first()
        out.append(record_dict(r, p))
    return out


@router.get("/records/{rid}")
def lire(rid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    r = _record(db, user, rid)
    p = db.scalars(select(Prediction).where(Prediction.ecg_record_id == r.id)).first()
    out = {**record_dict(r, p), "qc": r.qc}
    if r.qc_statut == "inexploitable":
        out["consignes"] = inference.CONSIGNES_INEXPLOITABLE
    return out


@router.get("/records/{rid}/signal")
def lire_signal(rid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    r = _record(db, user, rid)
    try:
        _, x_mv, _ = inference.signal(r)
    except inference.ErreurLecture as e:
        raise HTTPException(422, str(e)) from e
    return {"leads": wrapper.leads(), "fs": 100, "unite": "mV",
            "signal": [[round(float(v), 4) for v in lead] for lead in x_mv]}


@router.get("/predictions/{pid}")
def lire_prediction(pid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    return prediction_dict(_prediction(db, user, pid))


@router.get("/predictions/{pid}/explanation")
def lire_explication(pid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    p = _prediction(db, user, pid)
    return {"statut": p.explication_statut, "explication": p.explication if p.explication_statut == "done" else None,
            "mention": "Influence numérique, pas une localisation médicale."}


@router.post("/predictions/{pid}/explanation/retry")
def relancer_explication(pid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    p = _prediction(db, user, pid)
    if p.explication_statut == "error":
        p.explication_statut = "pending"
        db.commit()
        inference.lancer_explication(p.id)
    return {"statut": p.explication_statut}


@router.post("/predictions/{pid}/rapport", dependencies=[Depends(limiter("rapport", 5, 60))])
def rediger_rapport(pid: int, user: User = Depends(utilisateur_courant), db: Session = Depends(get_db)) -> dict:
    p = _prediction(db, user, pid)
    if not consents.actif(db, user, "llm_externe"):
        raise HTTPException(403, "Pour obtenir une explication rédigée par l'IA, acceptez l'envoi d'un résumé "
                                 "anonyme (sans nom ni signal) au service Groq dans Profil > Consentements.")
    if not (p.rapport_llm or {}).get("rapport"):
        p.rapport_llm = rapport.generer(p.resume.get("entree_llm") or {})
        db.commit()
    return p.rapport_llm
