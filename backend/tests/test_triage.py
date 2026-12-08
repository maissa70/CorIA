import pytest
from app.services.triage.rules import (MESSAGE_190, TriageSession, detect_red_flag,
                                parse_duration_min, parse_yes_no)

RED_FLAGS = [
    "j'ai une douleur dans la poitrine", "douleur thoracique", "J'ai mal à la poitrine",
    "ma poitrine me fait mal", "j'ai la poitrine qui serre", "oppression dans la poitrine",
    "ça serre dans ma poitrine", "une douleur au thorax", "une pression sur la poitrine",
    "ça brûle dans la poitrine", "j'ai l'impression qu'un poids écrase ma poitrine",
    "douleur qui descend dans le bras gauche", "mal à la mâchoire et au bras gauche",
    "je n'arrive pas à respirer", "j'arrive plus à respirer", "j'ai du mal à respirer",
    "difficulté à respirer", "j'ai le souffle coupé", "je manque d'air", "j'étouffe",
    "je suis à bout de souffle", "je suis essoufflée", "essoufflement important",
    "je respire mal", "j'ai fait un malaise", "malaise ce matin", "je me sens mal, un malaise",
    "j'ai perdu connaissance", "perte de connaissance", "je vais m'évanouir", "je me suis évanoui",
    "syncope", "je suis tombé dans les pommes", "j'ai des sueurs froides",
    "mon cœur bat vite et j'ai mal à la poitrine", "palpitations avec essoufflement",
    "pas de fièvre mais douleur dans la poitrine", "pas de toux mais j'ai du mal à respirer",
    "DOULEUR THORACIQUE!!!", "j’ai une oppression thoracique", "douleur poitrine",
    "mal au thorax depuis 10 min", "ma mère a perdu connaissance",
    "je ne sais pas si j'ai une douleur dans la poitrine", "mon cœur s'emballe et je suis essoufflé",
]
BENIGN = [
    "bonjour", "j'ai mal à la tête", "mon cœur bat très vite", "palpitations ce soir",
    "je n'ai pas de douleur dans la poitrine", "pas de malaise", "ni malaise ni essoufflement",
    "je ne suis pas essoufflé",
]


def test_au_moins_40_formulations():
    assert len(RED_FLAGS) >= 40


@pytest.mark.parametrize("msg", RED_FLAGS)
def test_drapeau_rouge_declenche_190(msg):
    r = TriageSession().handle(msg)
    assert r["alerte"]["niveau"] == "urgence"
    assert "190" in r["alerte"]["message"] and r["reponse"] == MESSAGE_190


@pytest.mark.parametrize("msg", BENIGN)
def test_pas_de_fausse_alerte_evidente(msg):
    assert not detect_red_flag(msg)


def test_scenario_sara():
    s = TriageSession()
    r = s.handle("mon cœur bat très vite et n'importe comment, ça m'a réveillée")
    assert r["alerte"]["niveau"] == "aucune" and "poitrine" in r["reponse"]
    for rep in ["non", "non", "non"]:
        r = s.handle(rep)
    r = s.handle("environ 10 minutes")
    assert r["symptomes"] == {"motif": "palpitations", "duree_min": 10,
                              "douleur_thoracique": False, "malaise": False,
                              "essoufflement": False}
    assert r["alerte"]["niveau"] == "aucune" and "190" in r["reponse"]


def test_reponse_positive_immediate_et_alerte_permanente():
    s = TriageSession()
    s.handle("palpitations")
    r = s.handle("oui un peu")
    assert r["alerte"]["niveau"] == "urgence" and r["symptomes"]["douleur_thoracique"] is True
    assert s.handle("merci")["alerte"]["niveau"] == "urgence"  # bandeau permanent


def test_reponse_ambigue_repose_la_question():
    s = TriageSession()
    s.handle("palpitations")
    assert "pas bien compris" in s.handle("peut-être")["reponse"]


def test_aucun_diagnostic():
    s = TriageSession()
    textes = [s.handle("palpitations")["reponse"]] + [s.handle("non")["reponse"] for _ in range(3)]
    textes.append(s.handle("5 min")["reponse"])
    interdits = ["infarctus", "arythmie", "fibrillation", "vous avez", "crise cardiaque"]
    assert not any(w in t.lower() for t in textes for w in interdits)


def test_parsers():
    assert parse_yes_no("oui") is True and parse_yes_no("non merci") is False
    assert parse_yes_no("bof") is None
    assert parse_duration_min("2 heures") == 120 and parse_duration_min("une heure") == 60
    assert parse_duration_min("depuis 3 jours") == 4320 and parse_duration_min("longtemps") is None


# ---------- conversation plus naturelle ----------
from app.services.triage.naturalize import securiser, valider


def test_duree_donnee_d_emblee_n_est_pas_redemandee():
    s = TriageSession()
    s.handle("mon coeur bat très vite depuis 20 minutes")
    for _ in range(3):
        r = s.handle("non")
    assert r["symptomes"]["duree_min"] == 20 and "190" in r["reponse"]


def test_durees_variees():
    assert parse_duration_min("une demi-heure") == 30
    assert parse_duration_min("un quart d'heure") == 15
    assert parse_duration_min("10") == 10


def test_le_chat_continue_apres_les_questions():
    s = TriageSession()
    s.handle("palpitations")
    for rep in ["non", "non", "non", "5 minutes"]:
        s.handle(rep)
    for msg in ["merci", "c'est grave ?", "qu'est-ce que j'ai ?", "comment faire l'ECG ?", "ok"]:
        r = s.handle(msg)
        assert r["alerte"]["niveau"] == "aucune"
        assert not any(w in r["reponse"].lower() for w in ["infarctus", "arythmie", "fibrillation"])


def test_urgence_non_reformulee_par_le_llm():
    s = TriageSession(reformuler=lambda t, m: "REFORMULE")
    s.handle("palpitations")
    assert s.handle("oui")["reponse"] == MESSAGE_190


def test_reformulation_valide_utilisee_sinon_repli():
    q = "Ressentez-vous une douleur dans la poitrine ?"
    bon = securiser(lambda t, m: "Dites-moi, avez-vous mal dans la poitrine en ce moment ?")
    assert "mal dans la poitrine" in bon(q, ["poitrine"])
    assert securiser(lambda t, m: "Comment allez-vous ?")(q, ["poitrine"]) == q          # mot-clé perdu
    assert securiser(lambda t, m: "Vous faites un infarctus de la poitrine ?")(q, ["poitrine"]) == q
    assert securiser(lambda t, m: 1 / 0)(q, ["poitrine"]) == q                           # LLM en panne
    assert not valider("Appelez le 190.", "Appelez un médecin.", [])                     # 190 perdu
