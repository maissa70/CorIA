"""Les journaux ne contiennent aucune donnée de santé en clair."""
import logging

from tests.test_ecg_request import consultation


def test_logs_sans_donnees_de_sante(alice, caplog):
    caplog.set_level(logging.DEBUG)
    consultation(alice, ("palpitations nocturnes très fortes", "depuis trois semaines", "au repos"))
    alice.put("/api/patients/me/profile", json={"allergies": "pénicilline", "traitements": "bisoprolol"})
    alice.post("/api/history/symptoms", json={"type": "vertige", "intensite": 7, "note": "en montant l'escalier"})
    texte = caplog.text.lower()
    for sensible in ("palpitations nocturnes", "pénicilline", "bisoprolol", "escalier", "alice@example.com"):
        assert sensible not in texte
