"""Interface Streamlit CorIA avec import CSV uniquement."""

from __future__ import annotations

import csv
import hashlib
import io
import re
import sys
import tempfile
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape

import numpy as np
import pandas as pd
import plotly.graph_objects as go
import streamlit as st
from plotly.subplots import make_subplots


st.set_page_config(page_title="CorIA — Comprendre mon ECG", page_icon="❤️", layout="wide")

ROOT = Path(__file__).resolve().parent
for module_dir in (ROOT / "src", ROOT / "code"):
    if str(module_dir) not in sys.path:
        sys.path.insert(0, str(module_dir))

from ecg_preproc import LEADS, load_norm_stats, preprocess
from explain import explain
from mesures import mesurer_ecg
from predictor import CorIAPredictor
from rapport_llm import MODELE_LLM, construire_entree, generer_rapport


CLASSES = ["NORM", "MI", "STTC", "CD", "HYP"]
MODELES = {
    "ResNet1D": ROOT / "artefacts" / "resnet1d_v1_crop_cosine_nopw_ens",
    "Transformer": ROOT / "artefacts" / "transformer",
}
DUREE_SIGNAL_S = 10
FREQUENCE_MODELE_HZ = 100
CLASSES_ANORMALES = ("MI", "STTC", "CD", "HYP")
NOMS_CLASSES = {
    "NORM": "Aucune anomalie majeure repérée",
    "MI": "Infarctus du myocarde (signes évocateurs)",
    "STTC": "Anomalies ST/T",
    "CD": "Trouble de la conduction",
    "HYP": "Hypertrophie",
}
EXPLICATIONS = {
    "NORM": (
        "Le modèle n'a pas repéré d'anomalie majeure parmi les cinq catégories qu'il connaît. "
        "Cela ne permet pas d'exclure un problème de santé. Seul un médecin peut interpréter "
        "ce résultat avec vos symptômes et votre dossier."
    ),
    "MI": (
        "Le modèle a repéré des signes pouvant évoquer une atteinte du muscle cardiaque, "
        "comme un infarctus. Ces signes ne suffisent pas à établir un diagnostic et peuvent "
        "avoir d'autres explications. Un médecin doit les interpréter."
    ),
    "STTC": (
        "Le tracé présente des modifications possibles du segment ST ou de l'onde T, liés à "
        "la récupération électrique du cœur. Ces modifications peuvent avoir plusieurs causes. "
        "Un médecin doit les vérifier."
    ),
    "CD": (
        "Le signal électrique du cœur semble se propager plus lentement ou autrement que "
        "d'habitude dans les ventricules. Cela peut être sans gravité ou nécessiter un suivi. "
        "Seul un médecin peut le confirmer."
    ),
    "HYP": (
        "Le modèle a repéré des signes pouvant évoquer un épaississement des parois du cœur. "
        "La qualité du signal et d'autres facteurs peuvent influencer ce résultat. "
        "Un médecin peut déterminer s'il a une signification."
    ),
}
MESURES_PAR_CLASSE = {
    "CD": ("qrs_ms", "pr_ms", "axe_qrs_deg", "fc_bpm"),
    "MI": ("axe_qrs_deg", "qrs_ms", "fc_bpm"),
    "STTC": ("qtc_bazett_ms", "qt_ms", "fc_bpm"),
    "HYP": ("axe_qrs_deg", "qrs_ms", "fc_bpm"),
}
DETAILS_MESURES = {
    "fc_bpm": ("Fréquence cardiaque", "bpm", "60–100 bpm"),
    "rr_std_ms": ("Variabilité RR (écart-type)", "ms", "Non spécifiée"),
    "rr_cv": ("Variabilité RR (coefficient)", "rapport", "Non spécifiée"),
    "pr_ms": ("Intervalle PR", "ms", "120–200 ms"),
    "qrs_ms": ("Durée QRS", "ms", "< 120 ms"),
    "qt_ms": ("Intervalle QT", "ms", "Non spécifiée"),
    "qtc_bazett_ms": ("QTc (Bazett)", "ms", "< 450 ms (homme) / < 460 ms (femme)"),
    "qtc_fridericia_ms": ("QTc (Fridericia)", "ms", "< 450 ms (homme) / < 460 ms (femme)"),
    "axe_qrs_deg": ("Axe électrique", "degrés", "−30° à +90°"),
}
TEXTE_IMPRECISION = (
    "Mesures approximatives (signal à 100 Hz, une seule dérivation) : une imprécision de "
    "±20 ms est possible. Elles ne remplacent pas la lecture d'un cardiologue."
)


class ErreurCSV(ValueError):
    """Erreur de lecture ou de validation du fichier ECG."""


def _detecter_separateur(texte: str) -> str:
    for ligne in texte.splitlines():
        if ligne.strip():
            try:
                dialecte = csv.Sniffer().sniff(ligne, delimiters=",;\t")
                return dialecte.delimiter
            except csv.Error:
                break
    raise ErreurCSV("Impossible de détecter le séparateur CSV (virgule, point-virgule ou tabulation).")


def _normaliser_nom_colonne(nom: object) -> str:
    valeur = re.sub(r"\([^)]*\)", "", str(nom).strip().lstrip("\ufeff"))
    valeur = re.sub(r"[\s_.-]", "", valeur).upper()
    return valeur[4:] if valeur.startswith("LEAD") else valeur


def _lire_csv(contenu: bytes) -> tuple[np.ndarray, bool, bool]:
    """Lit le CSV via pandas et renvoie le signal (12, N), transposé, en-tête."""
    try:
        texte = contenu.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            texte = contenu.decode("cp1252")
        except UnicodeDecodeError as exc:
            raise ErreurCSV("Le fichier n'est pas un CSV texte lisible (UTF-8 ou Windows).") from exc

    if not texte.strip():
        raise ErreurCSV("Le fichier CSV est vide.")

    separateur = _detecter_separateur(texte)
    try:
        tableau = pd.read_csv(
            io.StringIO(texte),
            sep=separateur,
            header=None,
            dtype=str,
            decimal=".",
            keep_default_na=False,
            skip_blank_lines=True,
            engine="python",
        )
    except (pd.errors.ParserError, UnicodeError, ValueError) as exc:
        raise ErreurCSV(f"Lecture CSV impossible : {exc}") from exc

    if tableau.empty:
        raise ErreurCSV("Le fichier CSV ne contient aucune donnée.")

    entete_presente = False
    if tableau.shape[1] == len(LEADS):
        premiere_ligne = [_normaliser_nom_colonne(v) for v in tableau.iloc[0].tolist()]
        if premiere_ligne == LEADS:
            tableau = tableau.iloc[1:].reset_index(drop=True)
            entete_presente = True
    if tableau.empty:
        raise ErreurCSV("Le CSV contient un en-tête, mais aucune ligne de signal.")

    nb_lignes, nb_colonnes = tableau.shape
    if nb_colonnes == len(LEADS):
        transpose = False
    elif nb_lignes == len(LEADS):
        transpose = True
    else:
        raise ErreurCSV(
            "Le CSV doit contenir exactement 12 colonnes, ou 12 lignes à transposer. "
            f"Forme détectée : {nb_lignes} lignes × {nb_colonnes} colonnes."
        )

    valeurs = tableau.to_numpy(dtype=object)
    numerique = np.empty(valeurs.shape, dtype=np.float64)
    invalides = np.zeros(valeurs.shape, dtype=bool)
    manquants = np.zeros(valeurs.shape, dtype=bool)
    marqueurs_manquants = {"", "na", "n/a", "nan", "null", "none"}

    for ligne in range(valeurs.shape[0]):
        for colonne in range(valeurs.shape[1]):
            cellule = str(valeurs[ligne, colonne]).strip()
            if cellule.casefold() in marqueurs_manquants:
                numerique[ligne, colonne] = np.nan
                manquants[ligne, colonne] = True
                continue
            try:
                nombre = float(cellule)
            except (TypeError, ValueError):
                numerique[ligne, colonne] = np.nan
                invalides[ligne, colonne] = True
                continue
            numerique[ligne, colonne] = nombre
            if not np.isfinite(nombre):
                invalides[ligne, colonne] = True

    if transpose:
        signal = numerique
        mask_invalides = invalides
        mask_manquants = manquants
    else:
        signal = numerique.T
        mask_invalides = invalides.T
        mask_manquants = manquants.T

    descriptions = []
    for index, derivation in enumerate(LEADS):
        n_manquantes = int(mask_manquants[index].sum())
        n_invalides = int(mask_invalides[index].sum())
        if n_manquantes:
            descriptions.append(f"Dérivation {derivation} : {n_manquantes} valeurs manquantes")
        if n_invalides:
            position = int(np.flatnonzero(mask_invalides[index])[0]) + 1
            valeur = (
                valeurs[index, position - 1]
                if transpose
                else valeurs[position - 1, index]
            )
            descriptions.append(
                f"Dérivation {derivation} : valeur non numérique ou non finie "
                f"à l'échantillon {position} ({str(valeur)!r})"
            )
    if descriptions:
        raise ErreurCSV("Le signal contient des valeurs invalides. " + "; ".join(descriptions) + ".")

    if signal.shape[0] != len(LEADS):
        raise ErreurCSV(
            f"12 dérivations attendues ; forme finale reçue : {signal.shape}."
        )
    return signal.astype(np.float32), transpose, entete_presente


def _tracer_ecg(signal: np.ndarray, fs: int, unite: str, titre: str):
    temps = np.arange(signal.shape[1], dtype=np.float32) / fs
    figure = make_subplots(
        rows=6,
        cols=2,
        subplot_titles=LEADS,
        shared_xaxes=True,
        vertical_spacing=0.045,
        horizontal_spacing=0.08,
    )
    for index, derivation in enumerate(LEADS):
        ligne, colonne = divmod(index, 2)
        figure.add_trace(
            go.Scatter(
                x=temps,
                y=signal[index],
                mode="lines",
                name=derivation,
                line=dict(width=1),
            ),
            row=ligne + 1,
            col=colonne + 1,
        )
        figure.update_yaxes(title_text=unite, row=ligne + 1, col=colonne + 1)
    figure.update_xaxes(title_text="Temps (s)", row=6, col=1)
    figure.update_xaxes(title_text="Temps (s)", row=6, col=2)
    figure.update_layout(
        title=titre,
        height=1150,
        showlegend=False,
        margin=dict(t=65, b=35, l=45, r=20),
    )
    return figure


@st.cache_resource
def charger_stats(chemin: str) -> dict:
    return load_norm_stats(chemin)


@st.cache_resource
def charger_predictor(chemin_artefacts: str) -> CorIAPredictor:
    # Chaque export contient son propre coria_models.py.
    sys.modules.pop("coria_models", None)
    return CorIAPredictor(chemin_artefacts, device="cpu")


def _pretraiter_temporaire(signal: np.ndarray, fs: int, unite: str, stats: dict):
    """Sauvegarde le signal (12, N), appelle preprocess(), puis supprime le NPY temporaire."""
    if signal.ndim != 2 or signal.shape[0] != len(LEADS):
        raise ErreurCSV(f"Forme du signal incorrecte : (12, N) attendu, reçu {signal.shape}.")

    chemin_temp = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".npy", delete=False) as fichier_temp:
            chemin_temp = Path(fichier_temp.name)
        np.save(chemin_temp, signal)
        # Signature vérifiée : preprocess(path, fs, units, norm_stats, qc_seuils).
        # Les NPY de preprocess() doivent être des tableaux (12, N).
        x_norm, rapport_qc, x_mv = preprocess(
            chemin_temp,
            fs=fs,
            units="uV" if unite == "µV" else "mV",
            norm_stats=stats,
        )
    finally:
        if chemin_temp is not None:
            chemin_temp.unlink(missing_ok=True)

    forme_attendue = (len(LEADS), FREQUENCE_MODELE_HZ * DUREE_SIGNAL_S)
    if x_norm.shape != forme_attendue:
        raise ErreurCSV(f"Le prétraitement a renvoyé une forme inattendue : {x_norm.shape}.")
    return x_norm, rapport_qc, x_mv


def _afficher_resultats(analysis: dict):
    prediction = analysis["prediction"]
    classes = [classe for classe in CLASSES if classe in prediction]
    tableau = pd.DataFrame(
        [
            {
                "Classe": classe,
                "Probabilité calibrée": prediction[classe]["proba_calibree"],
                "Seuil": prediction[classe]["seuil"],
                "Positif": "Oui" if prediction[classe]["positif"] else "Non",
            }
            for classe in classes
        ]
    )
    st.dataframe(tableau, hide_index=True, width="stretch")

    figure = go.Figure()
    figure.add_trace(
        go.Bar(
            x=classes,
            y=[prediction[classe]["proba_calibree"] for classe in classes],
            name="Probabilité calibrée",
            marker_color="#3274a1",
        )
    )
    figure.add_trace(
        go.Scatter(
            x=classes,
            y=[prediction[classe]["seuil"] for classe in classes],
            mode="markers",
            marker=dict(symbol="line-ew", size=22, color="#c44e52", line=dict(width=2)),
            name="Seuil",
        )
    )
    figure.update_layout(
        title="Probabilités calibrées et seuils",
        yaxis=dict(title="Probabilité", range=[0, 1]),
        xaxis_title="Classe",
        legend=dict(orientation="h"),
        margin=dict(t=55, b=30),
    )
    st.plotly_chart(figure, width="stretch")

    positives = [classe for classe in classes if prediction[classe]["positif"]]
    if positives:
        st.info("Classes dépassant leur seuil : " + ", ".join(positives) + ".")
    else:
        st.info("Aucune classe ne dépasse son seuil.")


def _afficher_mesures(analysis: dict):
    try:
        # Signature source : mesurer_ecg(x_mV, qc=None), signal filtré en mV.
        resultat = mesurer_ecg(analysis["x_mv"], qc=analysis["qc"])
    except (ValueError, ImportError, RuntimeError) as exc:
        st.error(f"Impossible de calculer les mesures ECG : {exc}")
        return

    st.caption(
        f"Dérivation utilisée : {resultat['derivation'] or 'indisponible'} · "
        f"{resultat['battements']} battements détectés · "
        f"résolution : {resultat['resolution_ms']} ms"
    )
    tableau = pd.DataFrame(
        [
            {
                "Mesure": nom,
                "Valeur": info["valeur"],
                "Unité": info["unite"],
                "Statut": info["statut"],
            }
            for nom, info in resultat["mesures"].items()
        ]
    )
    st.dataframe(tableau, hide_index=True, width="stretch")
    if resultat["erreur"]:
        st.warning(resultat["erreur"])
    with st.expander("Détail du contrôle QRS"):
        st.json(resultat["controle_qrs"])
    st.caption(resultat["limite"])


def _afficher_explications(analysis: dict):
    est_transformer = analysis["nom_modele"] == "Transformer"
    methodes = {
        "Integrated Gradients — référence zéro": "ig_zero",
        "Integrated Gradients — référence floue": "ig_flou",
    }
    methodes["Attention rollout" if est_transformer else "Grad-CAM"] = (
        "rollout" if est_transformer else "gradcam"
    )

    choix = st.selectbox("Méthode d'explication", list(methodes), key="methode_explication")
    if not st.button("Générer l'explication", key="generer_explication"):
        return

    try:
        predictor = charger_predictor(str(MODELES[analysis["nom_modele"]]))
        document, figure = explain(
            analysis["x_norm"],
            analysis["x_mv"],
            predictor,
            method=methodes[choix],
        )
    except (ValueError, ImportError, RuntimeError, KeyError, TypeError, IndexError) as exc:
        st.error(f"Impossible de générer l'explication : {exc}")
        return

    st.pyplot(figure, clear_figure=True)
    if document["classes"]:
        resume = pd.DataFrame(
            [
                {
                    "Classe": classe["classe"],
                    "Probabilité": classe["proba"],
                    "Dérivations contributives": ", ".join(classe["derivations"]),
                    "Segments importants": len(classe["segments"]),
                }
                for classe in document["classes"]
            ]
        )
        st.dataframe(resume, hide_index=True, width="stretch")
    else:
        st.info("Aucune classe n'est positive au seuil retenu ; aucune carte de classe n'est affichée.")
    st.caption("Les attributions décrivent une influence numérique, pas une localisation diagnostique validée.")


def _valeur_mesure(info: dict) -> float | None:
    if info.get("statut") != "ok":
        return None
    try:
        valeur = float(info.get("valeur"))
    except (TypeError, ValueError):
        return None
    return valeur if np.isfinite(valeur) else None


def _etat_mesure(cle: str, valeur: float | None) -> str:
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
        if valeur < 460:
            return "dans la plage féminine, au-dessus du seuil masculin"
        return "au-dessus"
    if cle == "axe_qrs_deg":
        return "en dessous" if valeur < -30 else "au-dessus" if valeur > 90 else "dans la plage"
    return "plage de référence non spécifiée"


def _formater_mesure(cle: str, valeur: float | None) -> str:
    if valeur is None:
        return "non mesurable"
    if cle in ("fc_bpm", "axe_qrs_deg"):
        return f"{valeur:.1f}"
    if cle == "rr_cv":
        return f"{valeur:.3f}"
    return f"{valeur:.0f}"


def _obtenir_mesures_resume(analysis: dict) -> dict:
    resultat = analysis.get("mesures")
    if isinstance(resultat, dict):
        return resultat
    try:
        resultat = mesurer_ecg(analysis.get("x_mv"), qc=analysis.get("qc") or {})
    except (ValueError, ImportError, RuntimeError) as exc:
        resultat = {"mesures": {}, "erreur": str(exc)}
    analysis["mesures"] = resultat
    analyse_session = st.session_state.get("analyse")
    if isinstance(analyse_session, dict):
        analyse_session["mesures"] = resultat
    return resultat


def _generer_pdf(analysis: dict, resume: dict) -> bytes:
    from matplotlib import font_manager
    import matplotlib.pyplot as plt
    from reportlab.lib import colors
    from reportlab.lib.enums import TA_CENTER
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
    from reportlab.lib.units import mm
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import Image as PDFImage
    from reportlab.platypus import (
        KeepTogether,
        PageBreak,
        Paragraph,
        SimpleDocTemplate,
        Spacer,
        Table,
        TableStyle,
    )

    police = "Helvetica"
    try:
        chemin_police = Path(font_manager.findfont("DejaVu Sans"))
        if chemin_police.is_file() and "dejavusans" in chemin_police.name.lower():
            pdfmetrics.registerFont(TTFont("CorIADejaVuSans", str(chemin_police)))
            police = "CorIADejaVuSans"
    except (OSError, ValueError):
        pass

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="CorIATitle", parent=styles["Title"], fontName=police,
        fontSize=17, leading=21, alignment=TA_CENTER, spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="CorIAHeading", parent=styles["Heading2"], fontName=police,
        fontSize=12, leading=15, spaceBefore=8, spaceAfter=5,
    ))
    styles.add(ParagraphStyle(
        name="CorIANormal", parent=styles["BodyText"], fontName=police,
        fontSize=9, leading=12,
    ))
    styles.add(ParagraphStyle(
        name="CorIABanner", parent=styles["BodyText"], fontName=police,
        fontSize=9, leading=12, alignment=TA_CENTER,
    ))
    styles.add(ParagraphStyle(
        name="CorIATable", parent=styles["BodyText"], fontName=police,
        fontSize=8, leading=10,
    ))

    def paragraphe(texte: object, style: str = "CorIANormal") -> Paragraph:
        return Paragraph(escape(str(texte)), styles[style])

    def nombre(texte: object, decimales: int = 2) -> str:
        try:
            valeur = float(texte)
        except (TypeError, ValueError):
            return "Non disponible"
        return f"{valeur:.{decimales}f}" if np.isfinite(valeur) else "Non disponible"

    buffer_pdf = io.BytesIO()
    document = SimpleDocTemplate(
        buffer_pdf, pagesize=A4, rightMargin=15 * mm, leftMargin=15 * mm,
        topMargin=15 * mm, bottomMargin=18 * mm,
    )
    story = [
        paragraphe("CorIA — Résumé d'analyse ECG", "CorIATitle"),
        paragraphe(f"Date et heure : {datetime.now().astimezone().strftime('%d/%m/%Y %H:%M:%S %Z')}"),
        paragraphe(f"Modèle utilisé : {analysis.get('nom_modele', 'Non disponible')}"),
        paragraphe(
            f"Fréquence d'échantillonnage : {resume.get('frequence_hz', 'Non disponible')} Hz · "
            f"Unité du fichier : {resume.get('unite', 'Non disponible')}"
        ),
    ]
    nom_patient = str(resume.get("nom_patient") or "").strip()
    if nom_patient:
        story.append(paragraphe(f"Nom : {nom_patient}"))
    story.extend([
        Spacer(1, 7),
        Table(
            [[paragraphe(
                "Document généré par un outil de recherche. Résultat NON diagnostique, "
                "à interpréter par un médecin.",
                "CorIABanner",
            )]],
            colWidths=[document.width],
            style=TableStyle([
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#E8F0F7")),
                ("BOX", (0, 0), (-1, -1), 0.7, colors.HexColor("#527A9B")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
            ]),
        ),
        paragraphe("Contrôle qualité", "CorIAHeading"),
        paragraphe((analysis.get("qc") or {}).get("statut", "inconnu")),
        paragraphe("Probabilités calibrées et seuils", "CorIAHeading"),
    ])

    prediction = analysis.get("prediction") or {}
    lignes_classes = [[
        paragraphe("Classe", "CorIATable"),
        paragraphe("Probabilité calibrée", "CorIATable"),
        paragraphe("Seuil", "CorIATable"),
        paragraphe("Positif", "CorIATable"),
    ]]
    for classe in CLASSES:
        info = prediction.get(classe) or {}
        lignes_classes.append([
            paragraphe(NOMS_CLASSES.get(classe, classe), "CorIATable"),
            paragraphe(nombre(info.get("proba_calibree")), "CorIATable"),
            paragraphe(nombre(info.get("seuil")), "CorIATable"),
            paragraphe("Oui" if info.get("positif", False) else "Non", "CorIATable"),
        ])
    story.append(Table(
        lignes_classes,
        colWidths=[document.width * 0.43, document.width * 0.22, document.width * 0.17, document.width * 0.18],
        repeatRows=1,
        style=TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#DCE6EF")),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#AAB4BE")),
            ("FONTNAME", (0, 0), (-1, -1), police),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 5),
            ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ]),
    ))

    derivations = resume.get("derivations") or {}
    positives = [
        classe for classe in CLASSES
        if (prediction.get(classe) or {}).get("positif", False)
    ]
    if positives:
        story.append(paragraphe("Classes positives", "CorIAHeading"))
    for classe in positives:
        story.extend([
            paragraphe(NOMS_CLASSES.get(classe, classe), "CorIAHeading"),
            paragraphe(EXPLICATIONS.get(classe, "Explication non disponible.")),
            paragraphe(
                "Dérivations les plus influentes : "
                + (", ".join(derivations.get(classe, [])) or "Non disponible")
            ),
        ])

    resultat_mesures = analysis.get("mesures") or {}
    mesures = resultat_mesures.get("mesures") or {}
    story.append(paragraphe("Mesures ECG", "CorIAHeading"))
    lignes_mesures = [[
        paragraphe("Mesure", "CorIATable"),
        paragraphe("Valeur", "CorIATable"),
        paragraphe("Unité", "CorIATable"),
        paragraphe("Référence adulte indicative", "CorIATable"),
        paragraphe("Statut", "CorIATable"),
    ]]
    for cle, (nom, unite_defaut, reference) in DETAILS_MESURES.items():
        info = mesures.get(cle) or {}
        valeur = _valeur_mesure(info)
        statut = (
            f"{info.get('statut', 'non mesurable')} — {_etat_mesure(cle, valeur)}"
            if valeur is not None else "non mesurable"
        )
        lignes_mesures.append([
            paragraphe(nom, "CorIATable"),
            paragraphe(_formater_mesure(cle, valeur), "CorIATable"),
            paragraphe(info.get("unite", unite_defaut), "CorIATable"),
            paragraphe(reference, "CorIATable"),
            paragraphe(statut, "CorIATable"),
        ])
    story.append(Table(
        lignes_mesures,
        colWidths=[
            document.width * 0.22, document.width * 0.13, document.width * 0.11,
            document.width * 0.32, document.width * 0.22,
        ],
        repeatRows=1,
        style=TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#DCE6EF")),
            ("GRID", (0, 0), (-1, -1), 0.35, colors.HexColor("#AAB4BE")),
            ("FONTNAME", (0, 0), (-1, -1), police),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 4),
            ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ]),
    ))
    story.append(paragraphe(TEXTE_IMPRECISION))
    if resultat_mesures.get("erreur"):
        story.append(paragraphe(f"Note de mesure : {resultat_mesures.get('erreur')}"))

    rapport_llm = analysis.get("rapport_llm") or {}
    rapport = rapport_llm.get("rapport")
    if isinstance(rapport, dict):
        story.append(paragraphe(
            "Explication rédigée avec l'aide d'une IA (brouillon à relire)",
            "CorIAHeading",
        ))
        sections_ia = (
            ("ce_que_dit_le_resultat", "Ce que dit le résultat"),
            ("presentation_maladie", "Présentation de la maladie"),
            ("mesures_expliquees", "Mesures expliquées"),
            ("derivations_expliquees", "Dérivations expliquées"),
            ("points_de_vigilance", "Points de vigilance"),
            ("que_faire", "Que faire"),
            ("questions_au_medecin", "Questions au médecin"),
            ("resume_medecin", "Résumé pour le médecin"),
        )
        for cle, titre in sections_ia:
            story.append(paragraphe(titre, "CorIAHeading"))
            contenu_ia = rapport.get(cle)
            if cle == "questions_au_medecin" and isinstance(contenu_ia, list):
                story.extend(paragraphe(f"- {question}") for question in contenu_ia)
            elif isinstance(contenu_ia, str):
                story.append(paragraphe(contenu_ia))
        story.append(paragraphe(
            f"Généré par IA (Groq, modèle {rapport_llm.get('modele', MODELE_LLM)}). "
            "Non vérifié."
        ))

    signal = analysis.get("x_mv")
    if signal is not None:
        signal = np.asarray(signal)
        if signal.ndim == 2 and signal.shape[0] == len(LEADS):
            figure, axes = plt.subplots(6, 2, figsize=(8.3, 10.5), sharex=True)
            temps = np.arange(signal.shape[1]) / FREQUENCE_MODELE_HZ
            for index, axe in enumerate(axes.flat):
                axe.plot(temps, signal[index], linewidth=0.55)
                axe.set_title(LEADS[index], fontsize=8)
                axe.set_ylabel("mV", fontsize=7)
                axe.grid(True, linewidth=0.35, alpha=0.65)
                axe.tick_params(labelsize=6)
            axes[-1, 0].set_xlabel("Temps (s)")
            axes[-1, 1].set_xlabel("Temps (s)")
            figure.tight_layout()
            buffer_ecg = io.BytesIO()
            figure.savefig(buffer_ecg, format="png", dpi=150, bbox_inches="tight")
            plt.close(figure)
            buffer_ecg.seek(0)
            image_ecg = PDFImage(buffer_ecg)
            echelle = min(document.width / image_ecg.imageWidth, 145 * mm / image_ecg.imageHeight)
            image_ecg.drawWidth = image_ecg.imageWidth * echelle
            image_ecg.drawHeight = image_ecg.imageHeight * echelle
            story.append(KeepTogether([
                paragraphe("Tracé ECG (12 dérivations, 100 Hz)", "CorIAHeading"),
                image_ecg,
            ]))

    figure_explication = (analysis.get("explication") or {}).get("figure")
    if figure_explication is not None:
        buffer_explication = io.BytesIO()
        figure_explication.savefig(buffer_explication, format="png", dpi=150, bbox_inches="tight")
        buffer_explication.seek(0)
        image_explication = PDFImage(buffer_explication)
        hauteur_figure = document.height - 20 * mm
        echelle = min(
            document.width / image_explication.imageWidth,
            hauteur_figure / image_explication.imageHeight,
        )
        image_explication.drawWidth = image_explication.imageWidth * echelle
        image_explication.drawHeight = image_explication.imageHeight * echelle
        story.extend([
            PageBreak(),
            KeepTogether([
                paragraphe("Figure d'explication du modèle", "CorIAHeading"),
                image_explication,
            ]),
        ])

    def pied_de_page(canvas, _doc) -> None:
        canvas.saveState()
        canvas.setFont(police, 8)
        canvas.drawCentredString(A4[0] / 2, 8 * mm, "Données non conservées par l'application.")
        canvas.drawRightString(A4[0] - 15 * mm, 8 * mm, f"Page {_doc.page}")
        canvas.restoreState()

    document.build(story, onFirstPage=pied_de_page, onLaterPages=pied_de_page)
    return buffer_pdf.getvalue()


def _afficher_resume_patient(analysis: dict, frequence_hz: int, unite: str) -> None:
    qc = analysis.get("qc") or {}
    statut_qc = qc.get("statut", "inconnu")
    if statut_qc == "inexploitable":
        st.error("Le signal est de trop mauvaise qualité pour être interprété. Refaites l'enregistrement.")
        return
    if statut_qc == "ok":
        st.success("Contrôle qualité : signal exploitable.")
    else:
        st.warning("La qualité du signal est limitée et le résultat est peu fiable.")

    prediction = analysis.get("prediction") or {}
    classes_positives = [
        classe for classe in CLASSES_ANORMALES
        if (prediction.get(classe) or {}).get("positif", False)
    ]
    norm_positif = (prediction.get("NORM") or {}).get("positif", False)
    if not classes_positives:
        st.success(
            "Aucune anomalie détectée par ce modèle, qui ne connaît que 5 catégories. "
            "Cela ne remplace pas un avis médical."
        )
    elif norm_positif:
        st.info("Résultat ambigu : le modèle hésite entre normal et anormal. Un avis médical est nécessaire.")

    resultat_mesures = _obtenir_mesures_resume(analysis)
    mesures = resultat_mesures.get("mesures") or {}
    if resultat_mesures.get("erreur"):
        st.warning(f"Certaines mesures n'ont pas pu être calculées : {resultat_mesures.get('erreur')}")

    document_explication = ((analysis.get("explication") or {}).get("document") or {})
    if classes_positives and not document_explication:
        if st.button(
            "Voir les dérivations qui ont influencé le résultat",
            key="voir_derivations_resume",
        ):
            try:
                with st.spinner("Calcul des dérivations influentes…"):
                    predictor = charger_predictor(str(MODELES[analysis.get("nom_modele", "")]))
                    document_explication, figure_explication = explain(
                        analysis.get("x_norm"),
                        analysis.get("x_mv"),
                        predictor,
                        method="ig_zero",
                    )
                explication = {
                    "document": document_explication,
                    "figure": figure_explication,
                }
                analysis["explication"] = explication
                analyse_session = st.session_state.get("analyse")
                if isinstance(analyse_session, dict):
                    analyse_session["explication"] = explication
            except (ValueError, ImportError, RuntimeError, KeyError, TypeError, IndexError) as exc:
                st.warning(f"Les dérivations influentes ne sont pas disponibles : {exc}")
        document_explication = ((analysis.get("explication") or {}).get("document") or {})

    classes_resume = []
    derivations_resume = {}
    entrees_explication = document_explication.get("classes") or []
    for classe in classes_positives:
        info = prediction.get(classe) or {}
        try:
            probabilite = float(info.get("proba_calibree"))
            seuil = float(info.get("seuil"))
        except (TypeError, ValueError):
            niveau = "limitée"
        else:
            if not np.isfinite(probabilite) or not np.isfinite(seuil):
                niveau = "limitée"
            elif probabilite >= seuil + 0.25:
                niveau = "élevée"
            elif probabilite >= seuil + 0.10:
                niveau = "moyenne"
            else:
                niveau = "limitée"

        entree = next(
            (
                item for item in entrees_explication
                if (item or {}).get("classe") == classe
            ),
            {},
        )
        derivations = (entree or {}).get("derivations") or []
        derivations_resume[classe] = derivations
        classes_resume.append({
            "classe": classe,
            "nom": NOMS_CLASSES[classe],
            "explication": EXPLICATIONS[classe],
            "derivations": derivations,
            "confiance": niveau,
        })

        with st.container(border=True):
            st.subheader(NOMS_CLASSES[classe])
            st.write(EXPLICATIONS[classe])
            st.caption(f"Indicateur qualitatif du modèle : confiance {niveau}.")
            st.write(
                "Dérivations les plus influentes : "
                + (", ".join(derivations) if derivations else "Non disponible")
            )
            st.markdown("**Mesures indicatives**")
            for cle in MESURES_PAR_CLASSE[classe]:
                mesure = mesures.get(cle) or {}
                valeur = _valeur_mesure(mesure)
                nom, unite_defaut, plage = DETAILS_MESURES[cle]
                unite_mesure = mesure.get("unite", unite_defaut)
                etat = _etat_mesure(cle, valeur)
                st.write(
                    f"**{nom} :** {_formater_mesure(cle, valeur)} {unite_mesure} — "
                    f"{etat} (référence adulte indicative : {plage})."
                )
        st.caption(
            'Ces dérivations indiquent où le modèle a "regardé" dans le signal. '
            "Ce n'est pas une localisation médicale."
        )

    st.caption(TEXTE_IMPRECISION)

    consentement_ia = st.checkbox(
        "J'accepte l'envoi des résultats de mon analyse (sans nom ni signal) à un service d'IA externe (Groq) pour rédiger l'explication.",
        key="consentement_llm",
    )
    rapport_llm = analysis.get("rapport_llm") or {}
    if st.button(
        "Expliquer mes résultats avec l'IA",
        disabled=not consentement_ia,
        key="expliquer_resultats_ia",
    ):
        if not isinstance(rapport_llm.get("rapport"), dict):
            try:
                with st.spinner("Rédaction de l'explication..."):
                    analyse_ia = {**analysis, "fs": frequence_hz}
                    entree_ia = construire_entree(
                        analyse_ia,
                        resultat_mesures,
                        analysis.get("explication"),
                    )
                    rapport, motif = generer_rapport(entree_ia)
                rapport_llm = {
                    "rapport": rapport,
                    "modele": MODELE_LLM,
                    "erreur": motif or "Le rapport IA est indisponible.",
                }
            except Exception as exc:
                rapport_llm = {
                    "rapport": None,
                    "modele": MODELE_LLM,
                    "erreur": f"Préparation du rapport impossible ({type(exc).__name__}).",
                }
            analysis["rapport_llm"] = rapport_llm
            analyse_session = st.session_state.get("analyse")
            if isinstance(analyse_session, dict):
                analyse_session["rapport_llm"] = rapport_llm

    rapport_llm = analysis.get("rapport_llm") or {}
    rapport_ia = rapport_llm.get("rapport")
    if isinstance(rapport_ia, dict):
        st.warning(
            "Texte rédigé par une IA à partir des résultats du modèle. "
            "Brouillon non vérifié, à faire relire par un médecin."
        )
        texte_resultat = rapport_ia.get("ce_que_dit_le_resultat")
        if isinstance(texte_resultat, str):
            st.text(texte_resultat)
        sections_ia = (
            ("presentation_maladie", "Présentation de la maladie"),
            ("mesures_expliquees", "Mesures expliquées"),
            ("derivations_expliquees", "Dérivations expliquées"),
            ("points_de_vigilance", "Points de vigilance"),
            ("que_faire", "Que faire"),
            ("questions_au_medecin", "Questions au médecin"),
            ("resume_medecin", "Résumé pour le médecin"),
        )
        for cle, titre in sections_ia:
            with st.expander(titre):
                contenu = rapport_ia.get(cle)
                if cle == "questions_au_medecin" and isinstance(contenu, list):
                    for question in contenu:
                        if isinstance(question, str):
                            st.text(f"• {question}")
                elif isinstance(contenu, str):
                    st.text(contenu)
    elif rapport_llm.get("erreur"):
        st.info("Explication IA indisponible, le résumé standard reste valable.")
        st.caption(rapport_llm.get("erreur"))

    nom_patient = st.text_input(
        "Nom (facultatif, ajouté au PDF uniquement)",
        key="nom_patient_pdf",
    )
    resume = {
        "frequence_hz": frequence_hz,
        "unite": unite,
        "nom_patient": nom_patient,
        "classes": classes_resume,
        "derivations": derivations_resume,
    }
    try:
        pdf_bytes = _generer_pdf(analysis, resume)
    except Exception as exc:
        st.error(f"Impossible de générer le PDF : {type(exc).__name__}: {exc}")
    else:
        st.download_button(
            "Télécharger le résumé en PDF pour mon médecin",
            data=pdf_bytes,
            file_name="resume_ecg_coria.pdf",
            mime="application/pdf",
            key="telecharger_resume_pdf",
        )
    st.caption("Ce résultat est indicatif et ne remplace pas un avis médical. Consultez un médecin, surtout si vous avez des symptômes.")


st.title("CorIA — Comprendre mon ECG")
st.warning(
    "Outil d'aide à la compréhension, issu d'un projet de recherche. "
    "Ce n'est pas un dispositif médical et il ne remplace pas l'avis d'un médecin."
)
st.error(
    "Douleur thoracique, essoufflement important, malaise, perte de connaissance ou palpitations "
    "intenses : appelez immédiatement les urgences (SAMU 190 en Tunisie), quel que soit le résultat ci-dessous."
)

with st.sidebar:
    st.header("Paramètres")
    fs = int(
        st.number_input(
            "Fréquence d'échantillonnage (Hz)",
            min_value=1,
            max_value=5000,
            value=100,
            step=1,
            key="signal_fs",
        )
    )
    unite = st.selectbox("Unité du signal", ["mV", "µV"], key="signal_unite")
    with st.expander("Options avancées"):
        nom_modele = st.selectbox(
            "Modèle",
            list(MODELES),
            index=list(MODELES).index("ResNet1D"),
            key="modele_selectionne",
        )

    csv_modele = pd.DataFrame(np.zeros((1000, len(LEADS))), columns=LEADS).to_csv(index=False)
    st.download_button(
        "Télécharger un CSV modèle",
        data=csv_modele.encode("utf-8"),
        file_name="modele_ecg_12_derivations_1000_points.csv",
        mime="text/csv",
    )

st.header("Fichier ECG")
fichier_csv = st.file_uploader(
    "Importer un CSV : une ligne par échantillon, 12 colonnes dans l'ordre I, II, III, AVR, AVL, AVF, V1 à V6",
    type=["csv"],
    accept_multiple_files=False,
    key="fichier_csv",
)
st.caption("Importez le fichier CSV de votre ECG (12 colonnes, une ligne par mesure, 10 secondes).")

signal_brut = None
transposer = False
entete_presente = False
erreur_lecture = None
if fichier_csv is not None:
    try:
        signal_brut, transposer, entete_presente = _lire_csv(fichier_csv.getvalue())
    except ErreurCSV as exc:
        erreur_lecture = str(exc)
        st.error(erreur_lecture)
    except Exception as exc:
        erreur_lecture = f"Lecture du fichier impossible : {type(exc).__name__}: {exc}"
        st.error(erreur_lecture)

confirmation_troncature = False
if signal_brut is not None:
    if transposer:
        st.info("Le CSV contient 12 lignes de dérivations ; il a été transposé automatiquement.")
    if entete_presente:
        st.caption("En-tête de dérivations reconnu et ignoré.")

    nb_points = signal_brut.shape[1]
    nb_requis = fs * DUREE_SIGNAL_S
    signal_apercu = signal_brut[:, :nb_requis] if nb_points > nb_requis else signal_brut
    if nb_points > nb_requis:
        st.warning(
            f"Le CSV contient {nb_points} échantillons par dérivation ; "
            f"{nb_requis} sont requis pour 10 secondes à {fs} Hz."
        )
        confirmation_troncature = st.checkbox(
            f"Garder les {nb_requis} premiers échantillons (10 secondes)",
            key="confirmation_troncature",
        )
    elif nb_points < nb_requis:
        st.error(
            f"Signal trop court : {nb_points} échantillons par dérivation reçus, "
            f"{nb_requis} requis (10 secondes à {fs} Hz). "
            "Le signal ne sera ni complété ni analysé."
        )

    st.plotly_chart(
        _tracer_ecg(signal_apercu, fs, unite, "Aperçu du signal CSV"),
        width="stretch",
    )

empreinte_courante = None
if fichier_csv is not None:
    digest = hashlib.sha256(fichier_csv.getvalue()).hexdigest()
    empreinte_courante = f"{digest}:{fs}:{unite}:{nom_modele}:{confirmation_troncature}"
analyse_precedente = st.session_state.get("analyse")
if analyse_precedente and analyse_precedente["empreinte"] != empreinte_courante:
    st.session_state.pop("analyse", None)

consentement = st.checkbox(
    "J'accepte que mon fichier soit analysé. Il n'est pas enregistré après la fermeture de la page."
)
if st.button("Analyser", type="primary", width="stretch"):
    st.session_state.pop("analyse", None)
    try:
        if not consentement:
            raise ErreurCSV("Cochez la case de consentement avant de lancer l'analyse.")
        if fichier_csv is None:
            raise ErreurCSV("Importez un fichier CSV avant de lancer l'analyse.")
        if erreur_lecture:
            raise ErreurCSV(erreur_lecture)
        if signal_brut is None:
            raise ErreurCSV("Le fichier CSV ne contient pas de signal exploitable.")

        nb_requis = fs * DUREE_SIGNAL_S
        nb_points = signal_brut.shape[1]
        if nb_points < nb_requis:
            raise ErreurCSV(
                f"Signal trop court : {nb_points} échantillons par dérivation reçus, "
                f"{nb_requis} requis (10 secondes à {fs} Hz)."
            )
        if nb_points > nb_requis and not confirmation_troncature:
            raise ErreurCSV(
                f"Le signal contient {nb_points} échantillons. Cochez la case pour confirmer "
                f"l'utilisation des {nb_requis} premiers échantillons."
            )

        signal_a_traiter = signal_brut[:, :nb_requis] if nb_points > nb_requis else signal_brut
        stats = charger_stats(str(ROOT / "data" / "norm_stats.json"))
        x_norm, rapport_qc, x_mv = _pretraiter_temporaire(signal_a_traiter, fs, unite, stats)

        dossier_modele = MODELES[nom_modele]
        if not dossier_modele.is_dir():
            raise FileNotFoundError(f"Artefacts du modèle introuvables : {dossier_modele}")
        predictor = charger_predictor(str(dossier_modele))
        # predict reçoit exclusivement la sortie normalisée de preprocess().
        prediction = predictor.predict(x_norm)

        st.session_state["analyse"] = {
            "empreinte": empreinte_courante,
            "nom_modele": nom_modele,
            "x_norm": x_norm,
            "x_mv": x_mv,
            "qc": rapport_qc,
            "prediction": prediction,
            "nb_points_source": nb_points,
            "nb_points_utilises": signal_a_traiter.shape[1],
        }
    except (ErreurCSV, OSError, ValueError, KeyError, RuntimeError, ImportError, AssertionError) as exc:
        st.error(f"Analyse impossible : {exc}")

analysis = st.session_state.get("analyse")
if analysis and analysis["empreinte"] == empreinte_courante:
    if analysis["nb_points_utilises"] < analysis["nb_points_source"]:
        st.info("Analyse effectuée sur les 10 premières secondes, selon votre confirmation.")

    qc = analysis.get("qc") or {}
    statut = qc.get("statut", "inconnu")
    if statut == "ok":
        st.success("Contrôle qualité : signal exploitable")
    elif statut == "inexploitable":
        st.error("Contrôle qualité : signal inexploitable")
    else:
        st.warning("Contrôle qualité : signal peu fiable")

    onglets = st.tabs(["Mon résumé", "Prédiction (détails)", "Mesures", "Explications"])
    with onglets[0]:
        _afficher_resume_patient(analysis, fs, unite)
    with onglets[1]:
        _afficher_resultats(analysis)
    with onglets[2]:
        _afficher_mesures(analysis)
        with st.expander("Détails du contrôle qualité"):
            st.json(qc)
    with onglets[3]:
        _afficher_explications(analysis)
