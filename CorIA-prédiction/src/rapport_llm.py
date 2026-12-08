from __future__ import annotations

import json
import math
import os
import re
from decimal import Decimal, InvalidOperation
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env")

MODELE_LLM = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
SYSTEME = (
    "Tu rédiges un brouillon d'explication pour un patient, dans un projet de recherche "
    "(CorIA). Tu n'es pas médecin et tu ne poses AUCUN diagnostic. Utilise le conditionnel "
    "(« pourrait évoquer »). N'utilise que les données du JSON : n'invente aucune valeur, "
    "antécédent, symptôme ni traitement. Recopie les valeurs numériques exactement comme "
    "dans le JSON. Ne recommande aucun médicament ni examen précis ; recommande de consulter "
    "un médecin, rapidement si une anomalie est positive. Si le résultat est normal, ne "
    "rassure jamais seul : le modèle ne connaît que 5 catégories. Si `ambigu` est vrai, ou "
    "si les mesures semblent en désaccord avec les prédictions (ex. QRS large alors que le "
    "trouble de conduction est négatif, QTc allongé par un QRS large, PR non mesurable), "
    "signale la discordance sans la résoudre. Les mesures sont approximatives (100 Hz, une "
    "seule dérivation, ±20 ms). Les dérivations influentes indiquent où le modèle a "
    "« regardé », pas une localisation médicale. Langage simple, phrases courtes, niveau "
    "lycée, sans jargon non expliqué. Réponds en français, par un objet JSON valide uniquement, "
    "sans markdown."
)

_NOMS_CLASSES = {
    "NORM": "Normal",
    "MI": "Infarctus du myocarde (signes évocateurs)",
    "STTC": "Anomalies ST/T",
    "CD": "Trouble de la conduction",
    "HYP": "Hypertrophie",
}
_CLASSES = ("NORM", "MI", "STTC", "CD", "HYP")
_CLASSES_ANORMALES = ("MI", "STTC", "CD", "HYP")
_MESURES = {
    "fc_bpm": ("Fréquence cardiaque", "bpm", "60–100 bpm"),
    "pr_ms": ("Intervalle PR", "ms", "120–200 ms"),
    "qrs_ms": ("Durée QRS", "ms", "< 120 ms"),
    "qt_ms": ("Intervalle QT", "ms", "Aucune plage générique définie"),
    "qtc_bazett_ms": (
        "QTc (Bazett)",
        "ms",
        "< 450 ms (homme) / < 460 ms (femme); sexe non communiqué",
    ),
    "qtc_fridericia_ms": (
        "QTc (Fridericia)",
        "ms",
        "< 450 ms (homme) / < 460 ms (femme); sexe non communiqué",
    ),
    "axe_qrs_deg": ("Axe électrique", "degrés", "−30° à +90°"),
    "rr_std_ms": ("Variabilité RR (écart-type)", "ms", "Aucune plage de référence fournie"),
    "rr_cv": ("Variabilité RR (coefficient)", "rapport", "Aucune plage de référence fournie"),
}
_CLES_RAPPORT = (
    "ce_que_dit_le_resultat",
    "presentation_maladie",
    "mesures_expliquees",
    "derivations_expliquees",
    "points_de_vigilance",
    "que_faire",
    "questions_au_medecin",
    "resume_medecin",
)
_MOTS_INTERDITS = (
    "diagnostic confirmé",
    "vous avez un infarctus",
    "vous souffrez",
    "pas de risque",
    "rien à craindre",
    "aucun risque",
    "traitement",
    "médicament",
    "ordonnance",
)
_NOMBRE_RE = re.compile(r"(?<![\w])[-+]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?![\w])")


def _nombre_fini(valeur: object) -> float | None:
    try:
        nombre = float(valeur)
    except (TypeError, ValueError):
        return None
    return nombre if math.isfinite(nombre) else None


def _position_mesure(cle: str, valeur: float | None) -> str:
    if valeur is None:
        return "non mesurable"
    if cle == "fc_bpm":
        return "en dessous" if valeur < 60 else "au-dessus" if valeur > 100 else "dans la plage"
    if cle == "pr_ms":
        return "en dessous" if valeur < 120 else "au-dessus" if valeur > 200 else "dans la plage"
    if cle == "qrs_ms":
        return "au-dessus" if valeur >= 120 else "dans la plage"
    if cle in ("qtc_bazett_ms", "qtc_fridericia_ms"):
        if valeur < 450:
            return "dans la plage"
        if valeur >= 460:
            return "au-dessus"
        return "non mesurable"
    if cle == "axe_qrs_deg":
        return "en dessous" if valeur < -30 else "au-dessus" if valeur > 90 else "dans la plage"
    return "non mesurable"


def _document_explication(explication: dict | None) -> dict:
    if not isinstance(explication, dict):
        return {}
    document = explication.get("document")
    return document if isinstance(document, dict) else explication


def construire_entree(analysis: dict, resultat_mesures: dict, explication: dict | None) -> dict:
    qc = analysis.get("qc") or {}
    prediction = analysis.get("prediction") or {}
    classes = {}
    for classe in _CLASSES:
        details = prediction.get(classe) or {}
        probabilite = _nombre_fini(details.get("proba_calibree"))
        seuil = _nombre_fini(details.get("seuil"))
        if probabilite is not None and seuil is not None:
            confiance = (
                "élevée" if probabilite >= seuil + 0.25
                else "moyenne" if probabilite >= seuil + 0.10
                else "limitée"
            )
        else:
            confiance = "limitée"
        classes[classe] = {
            "nom_complet": _NOMS_CLASSES[classe],
            "proba_calibree": round(probabilite, 2) if probabilite is not None else None,
            "seuil": round(seuil, 2) if seuil is not None else None,
            "positif": bool(details.get("positif", False)),
            "confiance_qualitative": confiance,
        }

    classes_anormales = [
        classe for classe in _CLASSES_ANORMALES if classes[classe]["positif"]
    ]
    norm_positif = classes["NORM"]["positif"]
    document = _document_explication(explication)
    entrees_explication = document.get("classes") or []
    derivations = {}
    if entrees_explication:
        for classe in classes_anormales:
            entree = next(
                (
                    element for element in entrees_explication
                    if isinstance(element, dict) and element.get("classe") == classe
                ),
                {},
            )
            voies = entree.get("derivations") or []
            if isinstance(voies, list) and voies:
                derivations[classe] = [str(voie) for voie in voies]

    resultat_mesures = resultat_mesures if isinstance(resultat_mesures, dict) else {}
    mesures_brutes = resultat_mesures.get("mesures") or {}
    mesures = {}
    for cle, (nom, unite_defaut, plage) in _MESURES.items():
        info = mesures_brutes.get(cle) or {}
        statut = info.get("statut")
        valeur = _nombre_fini(info.get("valeur")) if statut == "ok" else None
        mesures[cle] = {
            "nom": nom,
            "valeur": valeur,
            "unite": info.get("unite", unite_defaut),
            "plage_reference": plage,
            "position": _position_mesure(cle, valeur),
        }

    return {
        "statut_qc": qc.get("statut", "inconnu"),
        "modele": analysis.get("nom_modele", "inconnu"),
        "fs": analysis.get("fs"),
        "classes": classes,
        "derivations_influentes": derivations,
        "mesures": mesures,
        "classes_anormales_positives": classes_anormales,
        "norm_positif": norm_positif,
        "ambigu": bool(norm_positif and classes_anormales),
    }


def _texte_rapport(rapport: dict) -> str:
    textes = []
    for valeur in rapport.values():
        if isinstance(valeur, str):
            textes.append(valeur)
        elif isinstance(valeur, list):
            textes.extend(item for item in valeur if isinstance(item, str))
    return "\n".join(textes)


def _nombres_dans_entree(valeur: object) -> list[Decimal]:
    nombres = []
    if isinstance(valeur, bool) or valeur is None:
        return nombres
    if isinstance(valeur, (int, float)):
        if math.isfinite(float(valeur)):
            nombres.append(Decimal(str(valeur)))
    elif isinstance(valeur, str):
        texte = valeur.replace("−", "-")
        for correspondance in _NOMBRE_RE.finditer(texte):
            try:
                nombres.append(Decimal(correspondance.group().replace(",", ".")))
            except InvalidOperation:
                continue
    elif isinstance(valeur, dict):
        for element in valeur.values():
            nombres.extend(_nombres_dans_entree(element))
    elif isinstance(valeur, list):
        for element in valeur:
            nombres.extend(_nombres_dans_entree(element))
    return nombres


def _nombres_rapport(texte: str) -> list[str]:
    texte = texte.replace("−", "-").replace("–", "-").replace("—", "-")
    texte = re.sub(r"(?<=\d)-(?=\d)", " ", texte)
    texte = re.sub(r"(?m)^\s*[1-5][.)]\s*", "", texte)
    exemptions = (
        r"(?i)\b12\s+dérivations\b",
        r"(?i)\b5\s+catégories\b",
        r"(?i)\b10\s+secondes\b",
        r"(?i)\b100\s*hz\b",
        r"(?i)(?:±|\+/-)\s*20\s*ms\b",
        r"(?i)\bV[1-6]\b",
    )
    for motif in exemptions:
        texte = re.sub(motif, " ", texte)
    return [match.group() for match in _NOMBRE_RE.finditer(texte)]


def _nombre_present(nombre: str, valeurs_entree: list[Decimal]) -> bool:
    try:
        valeur = Decimal(nombre.replace(",", "."))
    except InvalidOperation:
        return False
    precision = len(nombre.replace(",", ".").partition(".")[2])
    tolerance = Decimal("0.5") if precision == 0 else Decimal(1).scaleb(-precision) / 2
    return any(abs(valeur - attendu) <= tolerance for attendu in valeurs_entree)


def _discordance_mesures(entree: dict) -> bool:
    mesures = entree.get("mesures") or {}
    qrs = mesures.get("qrs_ms") or {}
    pr = mesures.get("pr_ms") or {}
    qtc = mesures.get("qtc_bazett_ms") or {}
    qrs_large = qrs.get("position") == "au-dessus"
    cd_positif = "CD" in (entree.get("classes_anormales_positives") or [])
    qtc_allonge = qtc.get("position") == "au-dessus"
    return bool(
        (qrs_large and not cd_positif)
        or (qtc_allonge and qrs_large)
        or pr.get("position") == "non mesurable"
    )


def valider_rapport(rapport: dict, entree: dict) -> list[str]:
    problemes = []
    if not isinstance(rapport, dict):
        return ["La réponse doit être un objet JSON."]

    for cle in _CLES_RAPPORT:
        if cle not in rapport:
            problemes.append(f"Clé manquante : {cle}.")
        elif cle == "questions_au_medecin":
            questions = rapport.get(cle)
            if not isinstance(questions, list) or not 3 <= len(questions) <= 5:
                problemes.append("questions_au_medecin doit contenir 3 à 5 questions.")
            elif any(not isinstance(question, str) for question in questions):
                problemes.append("Chaque question_au_medecin doit être une chaîne.")
        elif not isinstance(rapport.get(cle), str):
            problemes.append(f"La valeur de {cle} doit être une chaîne.")

    texte = _texte_rapport(rapport)
    texte_minuscule = texte.casefold()
    for mot in _MOTS_INTERDITS:
        if mot.casefold() in texte_minuscule:
            problemes.append(f"Expression interdite : {mot}.")

    nombres_entree = _nombres_dans_entree(entree)
    for nombre in _nombres_rapport(texte):
        if not _nombre_present(nombre, nombres_entree):
            problemes.append(f"Nombre absent de l'entrée : {nombre}.")

    anomalies = entree.get("classes_anormales_positives") or []
    if entree.get("norm_positif") and not anomalies:
        if "ne remplace pas" not in texte_minuscule and "avis médical" not in texte_minuscule:
            problemes.append("Le résultat normal doit rappeler qu'il ne remplace pas un avis médical.")
    if entree.get("ambigu") or _discordance_mesures(entree):
        vigilance = rapport.get("points_de_vigilance")
        if not isinstance(vigilance, str) or not vigilance.strip():
            problemes.append("points_de_vigilance doit signaler l'ambiguïté ou la discordance.")
    return problemes


def _motif_court(exc: Exception) -> str:
    if str(exc) == "GROQ_API_KEY absente du fichier .env":
        return "GROQ_API_KEY absente du fichier .env"
    if str(exc) == "Réponse Groq vide.":
        return "Réponse Groq vide."
    if str(exc) == "Réponse Groq tronquée (limite de tokens atteinte).":
        return "Réponse Groq tronquée (limite de tokens atteinte)."
    status = getattr(exc, "status_code", None)
    if status == 401:
        return "Authentification Groq refusée (401)."
    if status == 429:
        return "Limite de requêtes Groq atteinte (429)."
    if status == 400:
        return "Requête Groq refusée (400)."
    if "timeout" in type(exc).__name__.casefold():
        return "Délai d'attente Groq dépassé."
    if isinstance(exc, json.JSONDecodeError):
        return "Réponse JSON invalide."
    return f"Erreur Groq ({type(exc).__name__})."


def _appeler_llm(entree: dict, rappel: str = "") -> dict:
    cle = os.getenv("GROQ_API_KEY")
    if not cle:
        raise RuntimeError("GROQ_API_KEY absente du fichier .env")

    from groq import Groq

    client = Groq(api_key=cle, timeout=60.0)
    cles = ", ".join(_CLES_RAPPORT)
    contenu = (
        "Réponds par un objet JSON valide, sans markdown. Le mot JSON est obligatoire. "
        f"Les clés de sortie sont : {cles}. "
        "ce_que_dit_le_resultat : 2 à 3 phrases, classes positives et confiance qualitative, "
        "sans probabilité brute. presentation_maladie : 2 à 3 phrases conditionnelles par "
        "classe positive, ou sens et limites d'aucune anomalie détectée. mesures_expliquees : "
        "valeurs exactes, rôle, position par rapport à la référence et imprécision ; dire "
        "« non mesurable » si nécessaire. Si une valeur numérique est présente mais que sa "
        "position est « non mesurable », explique que la valeur est calculée mais que sa "
        "comparaison n'est pas déterminée faute de référence ou de contexte. "
        "derivations_expliquees : regrouper les dérivations "
        "influentes en inférieures (II/III/AVF), latérales (I/AVL/V5/V6) et antéro-septales "
        "(V1-V4), sans localisation médicale. points_de_vigilance : discordances et limites. "
        "que_faire : consulter un médecin, rapidement si anomalie, apporter le PDF et appeler "
        "les urgences si symptômes. questions_au_medecin : liste de 3 à 5 questions. "
        "resume_medecin : 4 à 6 lignes factuelles. "
        f"Données JSON anonymes : "
        f"{json.dumps(entree, ensure_ascii=False)}"
    )
    if rappel:
        contenu += f"\nCorrige ces problèmes : {rappel}"
    messages = [
        {"role": "system", "content": SYSTEME},
        {"role": "user", "content": contenu},
    ]
    options = {
        "model": MODELE_LLM,
        "temperature": 0.2,
        "max_tokens": 4000,
        "messages": messages,
    }
    try:
        reponse = client.chat.completions.create(
            **options,
            response_format={"type": "json_object"},
        )
    except Exception as exc:
        detail = str(exc).casefold()
        if getattr(exc, "status_code", None) != 400 or not any(
            indice in detail for indice in ("response_format", "json_object", "json mode")
        ):
            raise
        reponse = client.chat.completions.create(**options)

    choix = reponse.choices[0] if reponse.choices else None
    if choix is None:
        raise RuntimeError("Réponse Groq vide.")
    if choix.finish_reason == "length":
        raise RuntimeError("Réponse Groq tronquée (limite de tokens atteinte).")
    contenu_reponse = choix.message.content
    if not isinstance(contenu_reponse, str) or not contenu_reponse.strip():
        raise RuntimeError("Réponse Groq vide.")
    rapport = json.loads(contenu_reponse)
    if not isinstance(rapport, dict):
        raise ValueError("La réponse JSON doit être un objet.")
    return rapport


def generer_rapport(entree: dict) -> tuple[dict | None, str]:
    rappel = ""
    for tentative in range(2):
        try:
            rapport = _appeler_llm(entree, rappel=rappel)
            problemes = valider_rapport(rapport, entree)
        except json.JSONDecodeError:
            if tentative == 0:
                rappel = "La réponse précédente n'était pas un JSON valide. Réponds uniquement par un objet JSON valide."
                continue
            return None, "Réponse JSON invalide."
        except Exception as exc:
            return None, _motif_court(exc)
        if not problemes:
            return rapport, ""
        if tentative == 0:
            rappel = "; ".join(problemes)
    return None, "Le rapport IA n'a pas passé les vérifications."
