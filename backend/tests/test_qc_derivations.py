"""Qualité du signal affichée au patient : part des dérivations sans défaut, jamais inventée."""
from app.routers.ecg import qc_derivations


def test_compte_les_derivations_ok():
    qc = {"derivations": {"I": {"statut": "ok"}, "II": {"statut": "ok"}, "V1": {"statut": "à vérifier"},
                          "V2": {"statut": "inexploitable"}}}
    assert qc_derivations(qc) == {"ok": 2, "total": 4}


def test_sans_detail_par_derivation_rien_n_est_affiche():
    assert qc_derivations(None) is None
    assert qc_derivations({}) is None
    assert qc_derivations({"statut": "ok"}) is None
