"""Chronologie, tableau de bord, journal de symptômes, fiches et exports (avec isolation)."""
from tests.test_ecg_request import consultation


def test_journal_symptomes_et_isolation(alice, bob):
    r = alice.post("/api/history/symptoms", json={"type": "palpitations", "intensite": 6,
                                                  "contexte": ["repos", "cafe", "inconnu"], "note": "le soir"})
    assert r.status_code == 200 and r.json()["contexte"] == ["repos", "cafe"]
    sid = r.json()["id"]
    assert alice.post("/api/history/symptoms", json={"type": "x", "intensite": 11}).status_code == 422
    assert bob.get("/api/history/symptoms").json() == []
    assert bob.delete(f"/api/history/symptoms/{sid}").status_code == 404
    assert alice.delete(f"/api/history/symptoms/{sid}").status_code == 200


def test_chronologie_et_tableau_de_bord(alice, bob):
    consultation(alice)
    alice.post("/api/history/symptoms", json={"type": "vertige", "intensite": 3})
    types = {e["type"] for e in alice.get("/api/history/timeline").json()}
    assert {"conversation", "orientation", "demande_ecg", "symptome"} <= types
    d = alice.get("/api/history/dashboard").json()
    assert d["demande_ecg"]["statut"] == "en_attente" and d["dernier_etat"]["issue"] == "ecg_conseille"
    assert d["symptomes"][0]["type"] == "vertige" and d["evolution"] == []
    assert bob.get("/api/history/timeline").json() == []
    assert bob.get("/api/history/dashboard").json()["demande_ecg"] is None


def test_fiches_et_exports(alice):
    alice.put("/api/patients/me/profile", json={"display_name": "Alice", "age": 60, "sexe": "F",
                                                "traitements": "bêtabloquant", "allergies": "aspirine",
                                                "contact_urgence_nom": "Sami", "contact_urgence_tel": "+216 20 000 000"})
    consultation(alice)
    alice.post("/api/history/symptoms", json={"type": "palpitations", "intensite": 5, "contexte": ["effort"]})
    f = alice.get("/api/reports/emergency").json()
    assert f["allergies"] == "aspirine" and f["numero_urgence"] == "190"
    for url in ("/api/reports/consultation.pdf", "/api/reports/export.pdf"):
        r = alice.get(url)
        assert r.status_code == 200 and r.content.startswith(b"%PDF"), url
    j = alice.get("/api/patients/me/export")
    assert "attachment" in j.headers["content-disposition"] and j.json()["profil"]["allergies"] == "aspirine"
