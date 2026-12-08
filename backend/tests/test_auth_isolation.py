"""Authentification, CSRF, isolation entre patients, consentements, export et suppression."""
from fastapi.testclient import TestClient

from app.db.models import User
from app.db.session import SessionLocal
from app.main import app
from tests.conftest import Patient


def test_mot_de_passe_hache_en_argon2(alice):
    with SessionLocal() as db:
        u = db.get(User, alice.id)
        assert u.password_hash.startswith("$argon2id$") and "motdepasse" not in u.password_hash


def test_cookie_httponly_et_samesite():
    c = TestClient(app)
    r = c.post("/api/auth/register", json={"email": "c@example.com", "password": "12345678xx",
                                           "consentement_donnees_sante": True})
    cookies = r.headers.get_list("set-cookie")
    session = next(h for h in cookies if h.startswith("coria_session="))
    assert "HttpOnly" in session and "samesite=lax" in session.lower()
    assert not any("HttpOnly" in h for h in cookies if h.startswith("coria_csrf="))


def test_inscription_sans_consentement_refusee():
    r = TestClient(app).post("/api/auth/register", json={
        "email": "x@example.com", "password": "12345678xx", "consentement_donnees_sante": False})
    assert r.status_code == 422


def test_doublon_et_mauvais_mot_de_passe(alice):
    c = TestClient(app)
    assert c.post("/api/auth/register", json={"email": "alice@example.com", "password": "12345678xx",
                                              "consentement_donnees_sante": True}).status_code == 409
    assert c.post("/api/auth/login", json={"email": "alice@example.com",
                                           "password": "faux"}).status_code == 401


def test_routes_protegees_sans_session():
    c = TestClient(app)
    for url in ("/api/auth/me", "/api/chat/sessions", "/api/patients/me/profile",
                "/api/ecg/requests/active", "/api/patients/me/export"):
        assert c.get(url).status_code == 401, url


def test_csrf_obligatoire_pour_modifier(alice):
    assert alice.c.post("/api/chat/sessions").status_code == 403  # sans en-tête CSRF
    assert alice.c.post("/api/chat/sessions", headers={"X-CSRF-Token": "faux"}).status_code == 403
    assert alice.post("/api/chat/sessions").status_code == 200


def test_isolation_conversations(alice, bob):
    sid = alice.post("/api/chat/sessions").json()["id"]
    alice.post(f"/api/chat/sessions/{sid}/messages", json={"message": "palpitations le soir"})
    assert bob.get(f"/api/chat/sessions/{sid}").status_code == 404
    assert bob.post(f"/api/chat/sessions/{sid}/messages", json={"message": "x"}).status_code == 404
    assert bob.delete(f"/api/chat/sessions/{sid}").status_code == 404
    assert bob.get("/api/chat/sessions").json() == []
    assert alice.get(f"/api/chat/sessions/{sid}").status_code == 200


def test_isolation_demande_ecg_et_export(alice, bob):
    sid = alice.post("/api/chat/sessions").json()["id"]
    for m in ("palpitations", "depuis deux jours", "au repos"):
        r = alice.post(f"/api/chat/sessions/{sid}/messages", json={"message": m})
    rid = r.json()["demande_ecg"]["id"]
    assert bob.get("/api/ecg/requests/active").json()["demande"] is None
    assert bob.post(f"/api/ecg/requests/{rid}/cancel").status_code == 404
    export_bob = bob.get("/api/patients/me/export").json()
    assert export_bob["conversations"] == [] and export_bob["demandes_ecg"] == []
    assert "palpitations" not in str(export_bob)


def test_profil_et_consentements(alice):
    r = alice.put("/api/patients/me/profile", json={"display_name": "Alice", "age": 54, "sexe": "F",
                                                    "traitements": "aucun", "allergies": "pénicilline"})
    assert r.status_code == 200 and r.json()["sexe"] == "F"
    etat = {c["kind"]: c["granted"] for c in alice.get("/api/patients/me/consents").json()}
    assert etat == {"donnees_sante": True, "llm_externe": True, "chat_contexte_ecg": False}
    r = alice.post("/api/patients/me/consents", json={"kind": "chat_contexte_ecg", "granted": True})
    assert {c["kind"]: c["granted"] for c in r.json()}["chat_contexte_ecg"] is True
    assert alice.post("/api/patients/me/consents",
                      json={"kind": "donnees_sante", "granted": False}).status_code == 422


def test_sans_consentement_llm_pas_d_appel_externe_mais_190_garanti():
    p = Patient("sans-llm@example.com", consent_llm=False)
    sid = p.post("/api/chat/sessions").json()["id"]
    r = p.post(f"/api/chat/sessions/{sid}/messages", json={"message": "bonjour"}).json()
    assert "Groq" in r["reponse"]
    r = p.post(f"/api/chat/sessions/{sid}/messages", json={"message": "j'ai mal à la poitrine"}).json()
    assert r["alerte"]["niveau"] == "urgence"


def test_suppression_du_compte(alice):
    sid = alice.post("/api/chat/sessions").json()["id"]
    alice.post(f"/api/chat/sessions/{sid}/messages", json={"message": "palpitations"})
    assert alice.delete("/api/patients/me", json={"confirmation_email": "autre@x.com"}).status_code == 422
    assert alice.delete("/api/patients/me", json={"confirmation_email": "alice@example.com"}).status_code == 200
    with SessionLocal() as db:
        assert db.get(User, alice.id) is None
    c = TestClient(app)
    assert c.post("/api/auth/login", json={"email": "alice@example.com",
                                           "password": "motdepasse-solide"}).status_code == 401


def test_deconnexion(alice):
    assert alice.post("/api/auth/logout").status_code == 200
    assert alice.get("/api/auth/me").status_code == 401
