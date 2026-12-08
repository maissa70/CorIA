"""Import d'ECG : refus des fichiers non autorisés, prédiction de bout en bout (Groq simulé)."""
import io
import os
from pathlib import Path

import numpy as np
import pytest

from app.core.config import get_settings
from app.services.files import MESSAGE_REFUS, FichierRefuse, valider
from ml import wrapper

FIX = Path(__file__).parent / "fixtures"
CSV = (FIX / "ecg_test_100hz.csv").read_bytes()
MAX = 20 * 1024 * 1024
modeles = pytest.mark.skipif(not wrapper.modeles_disponibles(), reason="artefacts absents")


@pytest.fixture(autouse=True)
def explications_synchrones():
    os.environ["CORIA_EXPLAIN_SYNC"] = "1"
    get_settings.cache_clear()
    yield
    os.environ.pop("CORIA_EXPLAIN_SYNC")
    get_settings.cache_clear()


def npy_bytes(arr) -> bytes:
    b = io.BytesIO()
    np.save(b, arr)
    return b.getvalue()


PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 64
MP4 = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 64
PDF = b"%PDF-1.7\n" + b"x" * 64
ZIP = b"PK\x03\x04" + b"\x00" * 64

REFUS = [
    ("photo.png", PNG), ("ecg.jpg", JPEG), ("video.mp4", MP4), ("ecg.pdf", PDF),
    ("archive.zip", ZIP), ("rapport.docx", ZIP),
    ("faux.csv", PNG), ("faux.csv", PDF), ("faux.csv", MP4),  # binaires renommés en .csv
    ("faux.npy", PDF), ("faux.npy", b"I,II\n1,2\n"),           # NPY sans signature
    ("texte.csv", b"Bonjour docteur,\nvoici mon ECG,\nmerci\n"),  # CSV non numérique
    ("faux.hea", b"n'importe quoi"),
    ("sans_extension", CSV),
]


@pytest.mark.parametrize("nom,data", REFUS, ids=[f"{n}-{i}" for i, (n, _) in enumerate(REFUS)])
def test_validation_refuse(nom, data):
    with pytest.raises(FichierRefuse):
        valider([(nom, data)], MAX)


def test_validation_accepte_les_formats_ecg():
    assert valider([("x.csv", CSV)], MAX).format == "csv"
    assert valider([("x.npy", npy_bytes(np.zeros((12, 1000), np.float32)))], MAX).format == "npy"
    hea = b"rec 12 100 1000\n" + b"".join(b"rec.dat 16 1000/mV 16 0 0 0 0 %s\n" % l.encode()
                                         for l in wrapper.leads())
    assert valider([("a.hea", hea), ("a.dat", b"\x01\x02" * 100)], MAX).format == "wfdb"


def test_validation_taille_max_et_paire_wfdb_incomplete():
    with pytest.raises(FichierRefuse):
        valider([("x.csv", CSV)], 1000)
    with pytest.raises(FichierRefuse):
        valider([("a.dat", b"\x01\x02" * 100)], MAX)


def test_api_refuse_une_image_avec_message_clair(alice):
    r = alice.post("/api/ecg/upload", files=[("fichiers", ("ecg.png", PNG, "image/png"))])
    assert r.status_code == 415 and r.json()["detail"] == MESSAGE_REFUS
    r = alice.post("/api/ecg/upload", files=[("fichiers", ("ecg.csv", PDF, "text/csv"))])
    assert r.status_code == 415
    assert alice.get("/api/ecg/records").json() == []


def test_upload_sans_session_refuse():
    from fastapi.testclient import TestClient

    from app.main import app
    r = TestClient(app).post("/api/ecg/upload", files=[("fichiers", ("e.csv", CSV, "text/csv"))])
    assert r.status_code == 401


@modeles
def test_bout_en_bout_demande_import_prediction_explication_rapport_pdf(alice, bob):
    from tests.test_ecg_request import consultation
    sid, r = consultation(alice)
    rid = r["demande_ecg"]["id"]

    up = alice.post("/api/ecg/upload", files=[("fichiers", ("mon ecg.csv", CSV, "text/csv"))],
                    data={"fs": "100", "unite": "mV", "modele": "ResNet1D"})
    assert up.status_code == 200, up.text
    body = up.json()
    assert body["inexploitable"] is False
    p = body["prediction"]
    assert set(p["probabilites"]) == {"NORM", "MI", "STTC", "CD", "HYP"}
    assert body["demande_ecg"]["statut"] == "recu" and body["demande_ecg"]["id"] == rid
    assert body["record"]["request_id"] == rid
    assert "entree_llm" not in p["resume"]
    assert alice.get("/api/ecg/requests/active").json()["demande"] is None

    # la conversation d'origine reprend avec le contexte
    msgs = alice.get(f"/api/chat/sessions/{sid}").json()["messages"]
    assert msgs[-1]["content"].startswith("Vous avez importé l'ECG que je vous avais demandé")

    # explication (synchrone en test)
    e = alice.get(f"/api/ecg/predictions/{p['id']}/explanation").json()
    assert e["statut"] == "done" and "pas une localisation médicale" in e["mention"]
    if p["positifs"] and p["positifs"] != ["NORM"]:
        assert len(e["explication"]["classes"][0]["carte"]) == 12

    # signal pour le visualiseur
    s = alice.get(f"/api/ecg/records/{body['record']['id']}/signal").json()
    assert len(s["signal"]) == 12 and len(s["signal"][0]) == 1000

    # rapport LLM (simulé) validé par rapport_llm.valider_rapport
    rap = alice.post(f"/api/ecg/predictions/{p['id']}/rapport").json()
    assert rap["rapport"] and not rap["erreur"]

    # PDF
    pdf = alice.get(f"/api/reports/predictions/{p['id']}.pdf")
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")

    # isolation : Bob ne voit rien
    for url in (f"/api/ecg/predictions/{p['id']}", f"/api/ecg/records/{body['record']['id']}/signal",
                f"/api/reports/predictions/{p['id']}.pdf", f"/api/ecg/predictions/{p['id']}/explanation"):
        assert bob.get(url).status_code == 404, url
    assert bob.post(f"/api/ecg/predictions/{p['id']}/rapport").status_code == 404

    # « Explique-moi mon résultat » : consentement requis
    assert alice.post(f"/api/chat/sessions/{sid}/explain-result").status_code == 403
    alice.post("/api/patients/me/consents", json={"kind": "chat_contexte_ecg", "granted": True})
    ex = alice.post(f"/api/chat/sessions/{sid}/explain-result").json()
    assert "ne permet pas d'exclure" in ex["reponse"]


@modeles
def test_import_spontane_sans_demande(alice):
    up = alice.post("/api/ecg/upload", files=[("fichiers", ("e.npy", npy_bytes(
        np.loadtxt(io.StringIO(CSV.decode()), delimiter=",", skiprows=1).T), "application/octet-stream"))],
        data={"fs": "100", "unite": "mV"})
    assert up.status_code == 200, up.text
    assert up.json()["demande_ecg"] is None and up.json()["prediction"]


@modeles
def test_qc_inexploitable_aucune_prediction(alice):
    plat = "\n".join([",".join(wrapper.leads())] + [",".join(["0"] * 12)] * 1000).encode()
    up = alice.post("/api/ecg/upload", files=[("fichiers", ("plat.csv", plat, "text/csv"))],
                    data={"fs": "100", "unite": "mV"})
    assert up.status_code == 200, up.text
    b = up.json()
    assert b["inexploitable"] is True and b["prediction"] is None
    assert "refaire l'examen" in b["consignes"]
    from app.db.models import Prediction
    from app.db.session import SessionLocal
    with SessionLocal() as db:
        assert db.query(Prediction).count() == 0


@modeles
def test_wfdb_paire_hea_dat(alice, tmp_path):
    import wfdb
    sig = np.loadtxt(io.StringIO(CSV.decode()), delimiter=",", skiprows=1)
    wfdb.wrsamp("rec", fs=100, units=["mV"] * 12, sig_name=wrapper.leads(), p_signal=sig,
                fmt=["16"] * 12, write_dir=str(tmp_path))
    files = [("fichiers", ("rec.hea", (tmp_path / "rec.hea").read_bytes(), "text/plain")),
             ("fichiers", ("rec.dat", (tmp_path / "rec.dat").read_bytes(), "application/octet-stream"))]
    up = alice.post("/api/ecg/upload", files=files)
    assert up.status_code == 200, up.text
    assert up.json()["record"]["format"] == "wfdb"
