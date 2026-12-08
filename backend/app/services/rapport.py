"""Rapport patient rédigé par le LLM, via rapport_llm.py (validation des chiffres incluse)."""
from __future__ import annotations

from app.core.config import get_settings
from app.services.llm import faux_rapport
from ml import wrapper


def generer(entree: dict) -> dict:
    module = wrapper.module("rapport_llm")
    s = get_settings()
    if s.fake_llm:
        rapport = faux_rapport(entree)
        problemes = module.valider_rapport(rapport, entree)
        return {"rapport": None if problemes else rapport, "modele": "simulé",
                "erreur": "; ".join(problemes)}
    rapport, motif = module.generer_rapport(entree)
    return {"rapport": rapport, "modele": s.groq_model,
            "erreur": motif or ("" if rapport else "Le rapport IA est indisponible.")}
