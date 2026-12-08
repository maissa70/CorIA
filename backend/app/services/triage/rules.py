"""Triage par règles déterministes (sans LLM, sans modèle appris).

Principe de sécurité : en cas de doute, on déclenche l'alerte 190 (un faux
positif coûte moins qu'un faux négatif). Aucun diagnostic n'est formulé (EF-03).
"""
from __future__ import annotations

import re
import unicodedata
from pathlib import Path

import yaml

MESSAGE_190 = (
    "Vos symptômes peuvent signaler une urgence. Appelez le 190 (SAMU) "
    "immédiatement ou faites-vous conduire aux urgences. Ne restez pas seul(e) "
    "et n'attendez pas l'analyse d'un ECG."
)
MESSAGE_ACCUEIL = (
    "Bonjour, je suis CorIA. Je peux vous aider à préparer et à comprendre un ECG. "
    "Dites-moi ce que vous ressentez. Je ne pose pas de diagnostic. En cas de douleur "
    "thoracique, de malaise ou d'essoufflement, appelez le 190."
)
MESSAGE_FIN = (
    "Merci pour vos réponses. Elles ne contiennent pas de signe d'alerte immédiat, mais je ne "
    "peux pas dire d'où viennent vos symptômes. Je vous conseille de faire un ECG, si possible "
    "pendant un épisode, puis de l'importer ici ; parlez-en aussi à un médecin. Si vous ressentez "
    "une douleur dans la poitrine, un malaise ou un essoufflement, appelez le 190."
)
MESSAGE_URGENCE_ACTIVE = (
    "Je comprends que ce soit angoissant. Le plus important maintenant : appelez le 190. "
    "Si quelqu'un est près de vous, demandez-lui de rester avec vous."
)
INTRO_PALPITATIONS = (
    "Je comprends, sentir son cœur battre vite ou de façon irrégulière peut être très "
    "inquiétant. Pour m'assurer que vous êtes en sécurité, je vais vous poser quelques "
    "questions rapides, une à la fois."
)
INTRO_AUTRE = (
    "Merci de m'en parler. Pour m'assurer que vous êtes en sécurité, je vais vous poser "
    "quelques questions rapides, une à la fois."
)
TRANSITIONS = ["D'accord.", "Très bien.", "Merci.", "Noté."]

_VOC = r"(douleur|mal|serr|ecras|brul|oppress|pression|lourd)\w*"
_ZONE = r"(poitrine|thorax|sternum)"
_PATTERNS = [
    _VOC + r"(\W+\w+){0,5}?\W+" + _ZONE,
    _ZONE + r"(\W+\w+){0,5}?\W+" + _VOC,
    r"thoracique",
    r"(douleur|mal|engourdi|serr)\w*(\W+\w+){0,4}?\W+(bras gauche|machoire|epaule gauche)",
    r"(difficulte|peine|mal)\w* a respirer",
    r"arrive (pas|plus) a respirer",
    r"souffle coupe|manque d'air|a bout de souffle|etouff|respire mal|respiration (difficile|sifflante)",
    r"essouffl",
    r"\bmalaise",
    r"(perdu|perdre|perte de) connaissance",
    r"evanoui|evanouir|syncope|dans les pommes",
    r"sueurs? froides?",
]
RED_FLAG_RE = [re.compile(p) for p in _PATTERNS]
CARDIAC_RE = re.compile(
    r"palpitation|coeur|battements?|tachycardie|rythme cardiaque|poitrine|\becg\b|electrocardiogramme"
)
PALPITATION_RE = re.compile(r"palpitation|tachycardie|coeur\W+(\w+\W+){0,3}(bat|vite|emball|cogne|tape)")
NEGATIONS = {"pas", "sans", "aucun", "aucune", "jamais", "ni", "non"}

_YES = re.compile(r"\b(oui|ouais|yep|yes|un peu|un petit peu|beaucoup|parfois|bien sur)\b")
_NO = re.compile(r"\b(non|nan|no|pas|jamais|aucun|aucune|negatif)\b")
_NUM = {"un": 1, "une": 1, "deux": 2, "trois": 3, "quatre": 4, "cinq": 5, "dix": 10,
        "quinze": 15, "vingt": 20, "trente": 30}


def normalize(text: str) -> str:
    t = text.lower().replace("’", "'").replace("œ", "oe")
    t = unicodedata.normalize("NFKD", t)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = re.sub(r"[^a-z0-9' ]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def detect_red_flag(text: str) -> bool:
    """Vrai si le texte évoque un drapeau rouge non nié.

    Une négation dans les 3 mots qui précèdent la mention l'annule, sauf si
    « mais » s'intercale ("pas de fièvre mais douleur dans la poitrine" -> alerte).
    """
    t = normalize(text)
    for rx in RED_FLAG_RE:
        for m in rx.finditer(t):
            window = t[: m.start()].split()[-3:]
            if any(w in NEGATIONS for w in window) and "mais" not in window:
                continue
            return True
    return False


def is_cardiac(text: str) -> bool:
    return bool(CARDIAC_RE.search(normalize(text)))


def parse_yes_no(text: str) -> bool | None:
    """True/False, ou None si ambigu. Un « oui » l'emporte toujours (prudence)."""
    t = normalize(text)
    if _YES.search(t):
        return True
    if _NO.search(t):
        return False
    return None


def parse_duration_min(text: str) -> int | None:
    t = normalize(text)
    if re.search(r"demi heure", t):
        return 30
    if re.search(r"quart d'heure", t):
        return 15
    m = re.search(r"(\d+|" + "|".join(_NUM) + r")\s*(h|heures?|min|minutes?|jours?|j)\b", t)
    if not m:
        return int(t) if re.fullmatch(r"\d{1,4}", t) else None
    n = int(m.group(1)) if m.group(1).isdigit() else _NUM[m.group(1)]
    unit = m.group(2)
    if unit.startswith("h"):
        return n * 60
    if unit.startswith("j"):
        return n * 1440
    return n


def load_questions() -> list[dict]:
    path = Path(__file__).with_name("questions.yaml")
    return yaml.safe_load(path.read_text(encoding="utf-8"))["questions"]


_HORS_SCRIPT = [
    (re.compile(r"merci|thanks"),
     "Avec plaisir. Prenez soin de vous. Quand vous aurez votre ECG, vous pourrez l'importer ici."),
    (re.compile(r"qu'est ce que j'ai|c'est quoi|diagnostic|maladie|c'est quelle"),
     "Je comprends que vous vouliez une réponse, mais je ne peux pas dire ce qui provoque vos "
     "symptômes : seul un médecin peut le faire après examen. Je peux en revanche vous aider à "
     "analyser votre ECG."),
    (re.compile(r"grave|dangereu|inquiet|peur|stress|anxi|angoiss"),
     "Je comprends votre inquiétude. Je ne peux pas dire si c'est grave : seul un médecin peut "
     "l'évaluer. Si vous ressentez une douleur dans la poitrine, un malaise ou un essoufflement, "
     "appelez le 190."),
    (re.compile(r"ecg|electro|comment|importer|fichier"),
     "Pour l'ECG, importez le fichier numérique (CSV, WFDB .hea + .dat ou NPY), si possible enregistré pendant un "
     "épisode. Je ne peux pas lire les photos ou les PDF."),
]
MESSAGE_DEFAUT_FIN = (
    "Je reste là pour vous aider avec votre ECG. Si vos symptômes changent ou s'aggravent "
    "(douleur dans la poitrine, malaise, essoufflement), appelez le 190."
)


class TriageSession:
    """Une session en mémoire : rien n'est écrit sur disque (ENF-03).

    reformuler : fonction optionnelle (texte, mots_cles) -> texte, qui rend le ton plus
    naturel. Elle n'est JAMAIS appelée pour le message 190 ni pour décider d'une alerte.
    """

    def __init__(self, reformuler=None) -> None:
        self.questions = load_questions()
        self.reformuler = reformuler
        self.etat = "accueil"  # accueil | questions | termine | urgence
        self.urgence = False
        self.i = 0
        self.symptomes: dict = {
            "motif": None, "duree_min": None, "douleur_thoracique": None,
            "malaise": None, "essoufflement": None,
        }

    # -- sortie au format du contrat d'API (section 3.3) --
    def _out(self, texte: str, mots_cles=(), fixe: bool = False) -> dict:
        if self.reformuler and not fixe and not self.urgence:
            texte = self.reformuler(texte, list(mots_cles))
        alerte = {"niveau": "urgence", "message": MESSAGE_190} if self.urgence else \
                 {"niveau": "aucune", "message": None}
        return {"reponse": texte, "alerte": alerte, "symptomes": dict(self.symptomes)}

    def _urgence(self, qid: str | None = None) -> dict:
        self.urgence, self.etat = True, "urgence"
        if qid:
            self.symptomes[qid] = True
        return self._out(MESSAGE_190, fixe=True)

    def _suivante(self, prefixe: str) -> dict:
        # saute les questions dont la réponse est déjà connue (ex. durée donnée d'emblée)
        while self.i < len(self.questions) and self.symptomes.get(self.questions[self.i]["id"]) is not None:
            self.i += 1
        if self.i >= len(self.questions):
            self.etat = "termine"
            return self._out(MESSAGE_FIN, ["190"])
        q = self.questions[self.i]
        return self._out(f"{prefixe} {q['texte']}".strip(), q.get("mots_cles", []))

    def handle(self, message: str) -> dict:
        if self.etat == "urgence":
            texte = MESSAGE_190 if detect_red_flag(message) else MESSAGE_URGENCE_ACTIVE
            return self._out(texte, fixe=True)

        if detect_red_flag(message):
            return self._urgence()

        if self.etat == "accueil":
            if is_cardiac(message):
                palp = bool(PALPITATION_RE.search(normalize(message)))
                self.symptomes["motif"] = "palpitations" if palp else "autre_cardiaque"
                self.symptomes["duree_min"] = parse_duration_min(message)
                self.etat = "questions"
                return self._suivante(INTRO_PALPITATIONS if palp else INTRO_AUTRE)
            return self._out(MESSAGE_ACCUEIL, ["190"])

        if self.etat == "questions":
            q = self.questions[self.i]
            val = parse_yes_no(message) if q["type"] == "bool" else parse_duration_min(message)
            if val is None:
                inv = "Pouvez-vous répondre par oui ou non ? " if q["type"] == "bool" else ""
                return self._out(f"Excusez-moi, je n'ai pas bien compris. {inv}{q['texte']}",
                                 q.get("mots_cles", []))
            if q["type"] == "bool" and val and q["urgence"]:
                return self._urgence(q["id"])
            self.symptomes[q["id"]] = val
            self.i += 1
            return self._suivante(TRANSITIONS[self.i % len(TRANSITIONS)])

        # etat == "termine" : le chat continue de répondre, sans jamais diagnostiquer
        t = normalize(message)
        for rx, rep in _HORS_SCRIPT:
            if rx.search(t):
                return self._out(rep, ["190"] if "190" in rep else [])
        return self._out(MESSAGE_DEFAUT_FIN, ["190"])


if __name__ == "__main__":  # python -m coria.triage.rules [--llm] [--debug]
    import sys

    reformuler = None
    if "--llm" in sys.argv:
        from coria.triage.naturalize import creer_reformulateur_ollama
        reformuler = creer_reformulateur_ollama()
    s = TriageSession(reformuler)
    print("CorIA :", MESSAGE_ACCUEIL)
    while True:
        r = s.handle(input("\nVous : "))
        print("\nCorIA :", r["reponse"])
        if "--debug" in sys.argv:
            print("  [", r["alerte"]["niveau"], r["symptomes"], "]")
