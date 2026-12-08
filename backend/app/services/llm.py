"""Accès au LLM (Groq) côté serveur uniquement, avec un faux client pour les tests et la démo.

CORIA_FAKE_LLM=1 remplace Groq par des réponses déterministes : aucune clé, aucun appel réseau.
"""
from __future__ import annotations

from types import SimpleNamespace

from app.core.config import get_settings


class LLMIndisponible(RuntimeError):
    pass


def _reponse(texte: str):
    msg = SimpleNamespace(content=texte)
    return SimpleNamespace(choices=[SimpleNamespace(message=msg, finish_reason="stop")])


class FakeCompletions:
    """Imite client.chat.completions.create : consultation courte qui oriente vers un ECG."""

    def create(self, model: str, messages: list[dict], **_: object):
        users = [m["content"] for m in messages if m["role"] == "user"]
        dernier = (users[-1] if users else "").lower()
        systeme = messages[0]["content"] if messages and messages[0]["role"] == "system" else ""
        if "humain" in dernier or "robot" in dernier or "une ia" in dernier:
            return _reponse(
                "Je suis une IA médicale, pas un médecin humain. Je mène cette consultation "
                "d'orientation comme le ferait une cardiologue. Revenons à vous : depuis quand "
                "ressentez-vous ces symptômes ?"
            )
        if "DERNIÈRE PRÉDICTION ECG" in systeme:
            return _reponse(
                "Votre ECG a été analysé par le modèle. Le résultat pourrait évoquer certains "
                "éléments à discuter avec un médecin ; un résultat normal ne permet pas "
                "d'exclure un problème. Parlez-en à votre médecin."
            )
        if len(users) >= 3:
            return _reponse(
                "Merci pour toutes ces précisions. Vous ne décrivez pas de signe d'alerte "
                "immédiat. Je vous conseille de faire un ECG, si possible pendant un épisode, "
                "puis de l'importer ici. [ORIENTATION:ECG]"
            )
        return _reponse(
            "Je comprends, merci de m'en parler. Racontez-moi quand cela a commencé et dans "
            "quelles circonstances cela arrive."
        )


class FakeGroq:
    def __init__(self, *_: object, **__: object) -> None:
        self.chat = SimpleNamespace(completions=FakeCompletions())


def client_groq():
    s = get_settings()
    if s.fake_llm:
        return FakeGroq()
    if not s.groq_api_key:
        raise LLMIndisponible("GROQ_API_KEY absente")
    from groq import Groq

    return Groq(api_key=s.groq_api_key, timeout=60.0)


def faux_rapport(entree: dict) -> dict:
    """Rapport patient déterministe (sans chiffres) qui passe valider_rapport()."""
    return {
        "ce_que_dit_le_resultat": "Le modèle a analysé votre tracé. Ce résultat est indicatif et ne remplace pas un avis médical.",
        "presentation_maladie": "Les catégories repérées pourraient évoquer des éléments à vérifier par un médecin.",
        "mesures_expliquees": "Les mesures sont approximatives et doivent être relues par un médecin.",
        "derivations_expliquees": "Les dérivations influentes indiquent où le modèle a regardé, pas une localisation médicale.",
        "points_de_vigilance": "Ce résultat peut être imprécis. Toute discordance doit être discutée avec un médecin.",
        "que_faire": "Consultez un médecin et apportez le PDF. En cas de symptômes, appelez les urgences.",
        "questions_au_medecin": [
            "Que signifie ce résultat pour moi ?",
            "Dois-je faire d'autres examens ?",
            "Quels signes doivent m'alerter ?",
        ],
        "resume_medecin": "Résumé généré à partir des sorties du modèle CorIA. Avis médical requis.",
    }
