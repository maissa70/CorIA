"""Rôle, langue et garde-fous du chat (sans appel réseau)."""
from types import SimpleNamespace

from app.services.chat import (ROLE_MEDECIN, SYSTEM_PROMPT, MedicalChat, detecter_issue,
                               progression)
from app.services.llm import FakeGroq
from app.services.triage.rules import MESSAGE_190


class Espion:
    """Faux client Groq qui enregistre les messages envoyés et renvoie un texte fixe."""

    def __init__(self, texte: str) -> None:
        self.texte, self.appels = texte, []
        self.chat = SimpleNamespace(completions=self)

    def create(self, **kw):
        self.appels.append(kw)
        msg = SimpleNamespace(content=self.texte)
        return SimpleNamespace(choices=[SimpleNamespace(message=msg, finish_reason="stop")])


def test_ligne_ambigue_remplacee_par_le_role_de_cardiologue():
    assert "prétends être un médecin humain" not in SYSTEM_PROMPT
    assert ROLE_MEDECIN in SYSTEM_PROMPT
    assert "médecin cardiologue virtuelle" in SYSTEM_PROMPT
    assert "réponds honnêtement que tu es une IA médicale" in " ".join(SYSTEM_PROMPT.split())


def test_langue_arabe_toujours_en_fusha():
    p = " ".join(SYSTEM_PROMPT.split())
    assert "arabe standard moderne (fusha)" in p
    assert "jamais en dialecte" in p


def test_question_parle_a_un_humain_reponse_honnete_et_consultation_poursuivie():
    chat = MedicalChat(client=FakeGroq())
    chat.handle("Bonjour, j'ai des palpitations le soir")
    r = chat.handle("Est-ce que je parle à un humain ?")
    assert "IA médicale" in r["reponse"]
    assert "pas un médecin humain" in r["reponse"]
    assert "?" in r["reponse"]  # la consultation continue par une question
    assert r["alerte"]["niveau"] == "aucune"


def test_le_prompt_systeme_envoye_contient_le_role():
    espion = Espion("D'accord, racontez-moi.")
    MedicalChat(client=espion).handle("Tu es humaine ?")
    systeme = espion.appels[0]["messages"][0]
    assert systeme["role"] == "system" and ROLE_MEDECIN in systeme["content"]


def test_drapeau_rouge_avant_le_llm():
    espion = Espion("ne doit pas être appelé")
    r = MedicalChat(client=espion).handle("j'ai une douleur dans la poitrine")
    assert r["reponse"] == MESSAGE_190 and r["issue"] == "urgence" and not espion.appels


def test_balise_urgence_du_llm_remplacee_par_190():
    r = MedicalChat(client=Espion("[URGENCE]")).handle("je me sens bizarre")
    assert r["reponse"] == MESSAGE_190 and r["alerte"]["niveau"] == "urgence"


def test_balise_orientation_retiree_et_detectee():
    texte, issue = detecter_issue("Je vous conseille un examen.\n[ORIENTATION:ECG]")
    assert issue == "ecg_conseille" and "[" not in texte
    assert detecter_issue("Rien d'inquiétant. [ORIENTATION:BENIN]")[1] == "benin"
    assert detecter_issue("Il serait utile de faire un ECG rapidement.")[1] == "ecg_conseille"
    assert detecter_issue("Comment allez-vous ?")[1] is None


def test_reconstruction_depuis_historique():
    hist = [{"role": "user", "content": "palpitations"},
            {"role": "assistant", "content": "Depuis quand ?"},
            {"role": "system_event", "content": "ignoré"}]
    chat = MedicalChat.from_history(hist, urgence=True, client=Espion("ok"))
    assert len(chat.history) == 2 and chat.urgence
    assert chat.handle("depuis hier")["alerte"]["niveau"] == "urgence"


def test_erreur_llm_message_prudent():
    class Panne:
        chat = SimpleNamespace(completions=SimpleNamespace(create=lambda **k: 1 / 0))
    r = MedicalChat(client=Panne()).handle("bonjour")
    assert "190" in r["reponse"]


def test_progression():
    p = progression(["palpitations depuis 2 jours", "au repos, après le café"])
    assert {"motif", "debut_duree", "circonstances"} <= set(p["themes_abordes"])
    assert 0 < p["pourcentage"] < 100
