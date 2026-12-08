"""Le wrapper encapsule le pipeline sans le modifier (chaque modèle avec son coria_models.py)."""
from pathlib import Path

import pytest

from ml import wrapper

FIXTURE = Path(__file__).parent / "fixtures" / "ecg_test_100hz.csv"
pytestmark = pytest.mark.skipif(not wrapper.modeles_disponibles(), reason="artefacts absents")


def test_deux_modeles_charges_avec_leur_propre_code():
    a = wrapper.charger_predictor("ResNet1D")
    b = wrapper.charger_predictor("Transformer")
    assert a is not b
    assert type(a.models[0]).__module__ == type(b.models[0]).__module__ == "coria_models"
    assert type(a.models[0]) is not type(b.models[0])
    assert wrapper.charger_predictor("ResNet1D") is a  # chargé une seule fois


def test_pipeline_identique_au_predicteur():
    x_norm, qc, x_mv = wrapper.pretraiter(FIXTURE, 100, "mV")
    assert x_norm.shape == (12, 1000) and qc["statut"] in ("ok", "à vérifier", "inexploitable")
    pred = wrapper.predire("ResNet1D", x_norm)
    assert set(pred) == set(wrapper.CLASSES)
    for v in pred.values():
        assert v["positif"] == (v["proba_calibree"] >= v["seuil"])
