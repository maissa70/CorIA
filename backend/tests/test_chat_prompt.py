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


class Sequence(Espion):
    """Faux client qui renvoie successivement plusieurs textes."""

    def __init__(self, *textes: str) -> None:
        super().__init__(textes[0])
        self.textes = list(textes)

    def create(self, **kw):
        self.texte = self.textes[min(len(self.appels), len(self.textes) - 1)]
        return super().create(**kw)


def test_detection_arabe_et_dialecte_tunisien():
    from app.services.chat import est_arabe
    assert est_arabe("أنا حزينة")
    assert est_arabe("عندي وجيعة في صدري")
    assert est_arabe("3andi wji3a fi sedri")
    assert est_arabe("galbi yodhrob barcha")
    assert not est_arabe("Bonjour, j'ai des palpitations depuis 3 jours, j'ai 37 ans")


def test_message_arabe_apres_echanges_en_francais_consigne_en_fin_de_contexte():
    from app.services.chat import CONSIGNE_ARABE
    espion = Espion("أنا آسفة لسماع ذلك. هل تشعرين بخفقان؟")
    chat = MedicalChat(history=[{"role": "assistant", "content": "Bonjour, je vous écoute."}],
                       client=espion)
    r = chat.handle("أنا حزينة")
    envoyes = espion.appels[-1]["messages"]
    assert envoyes[-1] == {"role": "system", "content": CONSIGNE_ARABE}
    assert envoyes[-2]["content"] == "أنا حزينة"
    assert "آسفة" in r["reponse"]


def test_message_francais_sans_consigne_arabe():
    from app.services.chat import CONSIGNE_ARABE
    espion = Espion("Depuis quand ?")
    MedicalChat(client=espion).handle("J'ai des palpitations")
    assert all(m["content"] != CONSIGNE_ARABE for m in espion.appels[-1]["messages"])


def test_reponse_en_francais_a_un_message_arabe_relancee_une_fois():
    seq = Sequence("Je suis désolée d'apprendre cela.", "أنا آسفة لسماع ذلك.")
    r = MedicalChat(client=seq).handle("أنا حزينة")
    assert len(seq.appels) == 2
    assert r["reponse"] == "أنا آسفة لسماع ذلك."


def test_reponse_francaise_commencant_par_une_lettre_arabe_relancee():
    seq = Sequence("أJe suis désolée d'apprendre que vous vous sentez triste.", "أنا آسفة.")
    r = MedicalChat(client=seq).handle("أنا حزينة")
    assert len(seq.appels) == 2 and r["reponse"] == "أنا آسفة."
