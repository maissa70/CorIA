"""Encapsulation du pipeline ML de CorIA-prédiction, sans le modifier.

Le code (src/, code/) et les artefacts restent dans CorIA-prédiction. Ce module :
- ajoute src/ et code/ au chemin d'import ;
- charge chaque modèle avec SON coria_models.py (dossier d'artefacts mis en tête de sys.path) ;
- expose preprocess / predict / mesures / explain / rapport derrière des fonctions simples.
"""
from __future__ import annotations

import json
import os
import sys
import threading
from pathlib import Path
from typing import Any

import numpy as np

from app.core.config import get_settings

CLASSES = ["NORM", "MI", "STTC", "CD", "HYP"]
_lock = threading.Lock()
_predictors: dict[str, Any] = {}
_modules: dict[str, Any] = {}
_norm_stats: dict | None = None


def _ajouter_chemins() -> None:
    s = get_settings()
    # La clé unique de l'application prime sur l'ancien .env de CorIA-prédiction
    # (load_dotenv ne remplace pas une variable déjà définie).
    os.environ["GROQ_API_KEY"] = s.groq_api_key
    os.environ["GROQ_MODEL"] = s.groq_model
    for d in (s.ml_root / "code", s.ml_root / "src"):
        if str(d) not in sys.path:
            sys.path.insert(0, str(d))


def module(nom: str):
    """Importe un module du pipeline (ecg_preproc, mesures, explain, rapport_llm, predictor)."""
    if nom not in _modules:
        _ajouter_chemins()
        _modules[nom] = __import__(nom)
        if nom == "rapport_llm":
            _modules[nom].MODELE_LLM = get_settings().groq_model
    return _modules[nom]


def norm_stats() -> dict:
    global _norm_stats
    if _norm_stats is None:
        chemin = get_settings().ml_root / "data" / "norm_stats.json"
        _norm_stats = json.loads(chemin.read_text(encoding="utf-8"))
    return _norm_stats


def charger_predictor(nom: str):
    """Charge un modèle une seule fois, avec le coria_models.py de son propre dossier."""
    with _lock:
        if nom in _predictors:
            return _predictors[nom]
        dossier = get_settings().artefacts[nom]
        if not (dossier / "weights.pt").exists():
            raise FileNotFoundError(f"Artefacts introuvables pour {nom}")
        CorIAPredictor = module("predictor").CorIAPredictor
        sys.modules.pop("coria_models", None)
        if str(dossier) in sys.path:
            sys.path.remove(str(dossier))
        sys.path.insert(0, str(dossier))
        try:
            pred = CorIAPredictor(str(dossier), device="cpu")
        finally:
            sys.modules.pop("coria_models", None)
            sys.path.remove(str(dossier))
        _predictors[nom] = pred
        return pred


def modeles_disponibles() -> list[str]:
    return [n for n, d in get_settings().artefacts.items() if (d / "weights.pt").exists()]


def charger_tous() -> list[str]:
    charges = []
    for nom in modeles_disponibles():
        charger_predictor(nom)
        charges.append(nom)
    return charges


def version_modele(nom: str) -> str:
    carte = get_settings().artefacts[nom] / "model_card.json"
    try:
        info = json.loads(carte.read_text(encoding="utf-8"))
        return str(info.get("version") or info.get("nom") or info.get("name") or Path(carte).parent.name)
    except (OSError, ValueError):
        return get_settings().artefacts[nom].name


def pretraiter(chemin: Path, fs: float | None, unite: str | None):
    """preprocess() tel quel, avec les statistiques de normalisation du train."""
    return module("ecg_preproc").preprocess(chemin, fs=fs, units=unite, norm_stats=norm_stats())


_calcul = threading.Lock()  # un seul calcul torch à la fois (prédiction ou explication)


def predire(nom: str, x_norm: np.ndarray) -> dict:
    pred = charger_predictor(nom)
    with _calcul:
        return pred.predict(x_norm)


def mesurer(x_mv: np.ndarray, qc: dict) -> dict:
    return module("mesures").mesurer_ecg(x_mv, qc=qc)


def expliquer(nom: str, x_norm: np.ndarray, x_mv: np.ndarray, methode: str = "ig_zero") -> dict:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    pred = charger_predictor(nom)
    with _calcul:
        doc, fig = module("explain").explain(x_norm, x_mv, pred, method=methode)
    plt.close(fig)
    return doc


def leads() -> list[str]:
    return list(module("ecg_preproc").LEADS)
