"""Textes patient et PDF du résultat ECG, repris de CorIA-prédiction/app.py (interface Streamlit).

Le contenu est identique à l'original ; seule la dépendance à Streamlit est retirée.
`_generer_pdf(analysis, resume)` attend les mêmes clés que dans app.py :
nom_modele, qc, prediction, mesures, rapport_llm, x_mv (et explication facultative).
"""
from __future__ import annotations

import io
from datetime import datetime
from pathlib import Path
from xml.sax.saxutils import escape

import matplotlib

matplotlib.use("Agg")
import numpy as np  # noqa: E402


LEADS = ["I", "II", "III", "AVR", "AVL", "AVF", "V1", "V2", "V3", "V4", "V5", "V6"]
MODELE_LLM = "Groq"


CLASSES = ["NORM", "MI", "STTC", "CD", "HYP"]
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
        canvas.drawCentredString(A4[0] / 2, 8 * mm, "Document généré par CorIA. Résultat non diagnostique.")
        canvas.drawRightString(A4[0] - 15 * mm, 8 * mm, f"Page {_doc.page}")
        canvas.restoreState()

    document.build(story, onFirstPage=pied_de_page, onLaterPages=pied_de_page)
    return buffer_pdf.getvalue()

