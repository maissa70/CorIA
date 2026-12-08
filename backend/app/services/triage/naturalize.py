"""Reformulation optionnelle des messages du chat par un petit LLM local (Ollama).

Le LLM ne décide de rien : il change seulement le ton d'une phrase déjà écrite.
Toute reformulation est validée ; au moindre doute on garde le texte d'origine.
"""
from __future__ import annotations

import json
import urllib.request

from app.services.triage.rules import normalize

INTERDITS = ["infarctus", "arythmie", "fibrillation", "crise cardiaque", "diagnostic",
             "traitement", "medicament", "ordonnance", "vous souffrez", "vous avez une"]

SYSTEM = (
    "Tu es l'assistant d'un prototype de recueil de symptômes cardiaques. Reformule le message "
    "donné en français chaleureux et naturel, comme un médecin attentionné qui parle à un patient. "
    "Règles strictes : garde exactement le même sens et la même question ; n'ajoute aucune "
    "information médicale, aucun conseil, aucune hypothèse de diagnostic ; si le message contient "
    "le numéro 190, garde-le ; reste court (3 phrases maximum) ; pas de liste, pas d'émoji. "
    "Réponds uniquement avec le texte reformulé."
)


def valider(original: str, candidat: str, mots_cles) -> bool:
    if not candidat or not candidat.strip():
        return False
    if len(candidat) > max(400, 2 * len(original)):
        return False
    n_orig, n_cand = normalize(original), normalize(candidat)
    if "190" in original and "190" not in candidat:
        return False
    if "?" in original and "?" not in candidat:
        return False
    if any(normalize(m) not in n_cand for m in mots_cles):
        return False
    return not any(w in n_cand and w not in n_orig for w in INTERDITS)


def securiser(fn):
    """Enveloppe une fonction de reformulation : validation + repli sur le texte d'origine."""
    def wrapper(texte: str, mots_cles=()) -> str:
        try:
            candidat = fn(texte, mots_cles)
        except Exception:
            return texte
        return candidat.strip() if valider(texte, candidat, mots_cles) else texte
    return wrapper


def creer_reformulateur_ollama(modele: str = "qwen2.5:3b", url: str = "http://localhost:11434",
                               timeout: float = 20.0, temperature: float = 0.4):
    def appeler(texte: str, mots_cles=()) -> str:
        corps = json.dumps({
            "model": modele, "stream": False, "options": {"temperature": temperature},
            "messages": [{"role": "system", "content": SYSTEM},
                         {"role": "user", "content": texte}],
        }).encode("utf-8")
        req = urllib.request.Request(url + "/api/chat", data=corps,
                                     headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))["message"]["content"]
    return securiser(appeler)
