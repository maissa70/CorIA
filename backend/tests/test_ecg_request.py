"""Cycle de vie de la demande d'ECG persistante et persistance du chat."""
from app.db.models import EcgRequest, TriageOutcome
from app.db.session import SessionLocal
from app.services.triage.rules import MESSAGE_190


def consultation(p, messages=("palpitations le soir", "depuis deux jours", "au repos, après un café")):
    sid = p.post("/api/chat/sessions").json()["id"]
    r = None
    for m in messages:
        r = p.post(f"/api/chat/sessions/{sid}/messages", json={"message": m}).json()
    return sid, r


def test_orientation_ecg_cree_une_demande_en_attente(alice):
    sid, r = consultation(alice)
    assert r["issue"] == "ecg_conseille" and "[ORIENTATION" not in r["reponse"]
    d = r["demande_ecg"]
    assert d["statut"] == "en_attente" and d["session_id"] == sid and "palpitations" in d["motif"]
    with SessionLocal() as db:
        o = db.query(TriageOutcome).filter_by(user_id=alice.id).one()
        assert o.issue == "ecg_conseille"


def test_demande_persistante_apres_deconnexion_reconnexion(alice):
    _, r = consultation(alice)
    alice.post("/api/auth/logout")
    alice.relogin()
    me = alice.get("/api/auth/me").json()
    assert me["demande_ecg"]["id"] == r["demande_ecg"]["id"]
    assert me["demande_ecg"]["statut"] == "en_attente"


def test_pas_de_doublon_nouvelle_orientation_met_a_jour(alice):
    _, r1 = consultation(alice)
    _, r2 = consultation(alice, ("vertiges et palpitations", "depuis une semaine", "à l'effort"))
    assert r1["demande_ecg"]["id"] == r2["demande_ecg"]["id"]
    assert "vertiges" in r2["demande_ecg"]["motif"]
    with SessionLocal() as db:
        assert db.query(EcgRequest).filter_by(user_id=alice.id, statut="en_attente").count() == 1


def test_annulation_puis_assistant_en_prend_acte(alice):
    sid, r = consultation(alice)
    rid = r["demande_ecg"]["id"]
    c = alice.post(f"/api/ecg/requests/{rid}/cancel")
    assert c.status_code == 200 and c.json()["demande"]["statut"] == "annule"
    assert alice.get("/api/ecg/requests/active").json()["demande"] is None
    assert alice.post(f"/api/ecg/requests/{rid}/cancel").status_code == 404  # déjà traitée
    with SessionLocal() as db:
        from app.db.models import User
        from app.services.ecg_requests import contexte_chat
        assert "annulé" in contexte_chat(db, db.get(User, alice.id))
    alice.post(f"/api/chat/sessions/{sid}/messages", json={"message": "bonjour"})
    with SessionLocal() as db:
        assert db.query(EcgRequest).get(rid).annulation_notifiee is True


def test_urgence_ne_cree_pas_de_demande(alice):
    sid, r = consultation(alice, ("palpitations", "et j'ai mal à la poitrine"))
    assert r["reponse"] == MESSAGE_190 and r["issue"] == "urgence"
    assert r["demande_ecg"] is None
    with SessionLocal() as db:
        assert db.query(EcgRequest).filter_by(user_id=alice.id).count() == 0
        assert db.query(TriageOutcome).filter_by(user_id=alice.id, issue="urgence").count() == 1
    s = alice.get(f"/api/chat/sessions/{sid}").json()
    assert s["urgence"] is True


def test_chat_persistant_et_reconstruit(alice):
    sid, _ = consultation(alice, ("palpitations", "depuis hier"))
    alice.relogin()
    s = alice.get(f"/api/chat/sessions/{sid}").json()
    roles = [m["role"] for m in s["messages"]]
    assert roles == ["assistant", "user", "assistant", "user", "assistant"]
    # la session est reconstruite depuis la base : la consultation continue et conclut
    r = alice.post(f"/api/chat/sessions/{sid}/messages", json={"message": "au repos"}).json()
    assert r["issue"] == "ecg_conseille"
