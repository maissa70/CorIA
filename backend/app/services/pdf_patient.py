"""PDF « Préparer ma consultation » et export PDF de toutes les données (reportlab)."""
from __future__ import annotations

import io
from datetime import datetime
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.services import resultat_textes as T

NOMS_ISSUES = {"benin": "Pas de signe d'alerte", "ecg_conseille": "ECG conseillé", "urgence": "Urgence (190)"}


def _doc(titre: str, blocs: list[tuple[str, list]]) -> bytes:
    styles = getSampleStyleSheet()
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=15 * mm, bottomMargin=16 * mm)
    p = lambda t, s="BodyText": Paragraph(escape(str(t)), styles[s])  # noqa: E731
    story = [p(titre, "Title"), p(f"Généré le {datetime.now().strftime('%d/%m/%Y %H:%M')}"),
             Table([[p("Document préparé avec CorIA, outil de recherche. Il ne contient aucun diagnostic : "
                       "il sert à préparer l'échange avec votre médecin.")]],
                   colWidths=[doc.width], style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#E8F0F7")),
                                                            ("BOX", (0, 0), (-1, -1), .7, colors.HexColor("#527A9B"))])),
             Spacer(1, 6)]
    for titre_bloc, lignes in blocs:
        story.append(p(titre_bloc, "Heading2"))
        if not lignes:
            story.append(p("Non renseigné."))
        for l in lignes:
            if isinstance(l, list):
                t = Table([[p(c) for c in row] for row in l], repeatRows=1,
                          style=TableStyle([("GRID", (0, 0), (-1, -1), .35, colors.HexColor("#AAB4BE")),
                                            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#DCE6EF"))]))
                story.append(t)
            else:
                story.append(p(l))
    doc.build(story)
    return buf.getvalue()


def _profil(user) -> list[str]:
    pr = user.profile
    if pr is None:
        return []
    sexe = {"F": "femme", "M": "homme", "autre": "autre"}.get(pr.sexe or "", "non renseigné")
    return [f"Nom : {user.display_name or 'non renseigné'}", f"Âge : {pr.age or 'non renseigné'} · Sexe : {sexe}",
            f"Antécédents : {pr.antecedents or 'non renseignés'}", f"Traitements : {pr.traitements or 'non renseignés'}",
            f"Allergies : {pr.allergies or 'non renseignées'}",
            f"Contact d'urgence : {pr.contact_urgence_nom or '—'} {pr.contact_urgence_tel or ''}"]


def consultation(user, symptomes, issues, predictions) -> bytes:
    lignes_sympt = [[["Date", "Symptôme", "Intensité", "Contexte", "Note"]] + [[
        s.created_at.strftime("%d/%m/%Y"), s.type, f"{s.intensite}/10", ", ".join(s.contexte or []), s.note]
        for s in symptomes]] if symptomes else []
    lignes_issues = [f"{o.created_at:%d/%m/%Y} : {NOMS_ISSUES[o.issue]}" + (f" — « {o.resume[:120]} »" if o.resume else "")
                     for o in issues]
    lignes_ecg = []
    for pr in predictions:
        anormales = [T.NOMS_CLASSES[c] for c in pr.positifs if c != "NORM"]
        mes = (pr.mesures.get("mesures") or {})
        def v(k):
            m = mes.get(k) or {}
            return T._formater_mesure(k, m.get("valeur") if m.get("statut") == "ok" else None)
        lignes_ecg.append(f"{pr.created_at:%d/%m/%Y} (modèle {pr.modele}) : " +
                          ("éléments repérés : " + ", ".join(anormales) if anormales else "aucune anomalie majeure repérée (ne permet pas d'exclure un problème)") +
                          f". FC {v('fc_bpm')} bpm, PR {v('pr_ms')} ms, QRS {v('qrs_ms')} ms, QTc {v('qtc_bazett_ms')} ms, axe {v('axe_qrs_deg')}°.")
    questions = ["Mes symptômes justifient-ils d'autres examens ?", "Faut-il adapter mes traitements ?",
                 "Quels signes doivent me faire appeler le 190 ?"]
    return _doc("Préparer ma consultation", [
        ("Mon profil", _profil(user)), ("Mes derniers symptômes", lignes_sympt),
        ("Issues d'orientation CorIA", lignes_issues),
        ("Derniers résultats ECG (indicatifs, non diagnostiques)", lignes_ecg + [T.TEXTE_IMPRECISION] if lignes_ecg else []),
        ("Questions à poser", questions)])


def export_toutes_donnees(export: dict) -> bytes:
    """Version lisible de l'export JSON : chaque section et chaque élément."""
    blocs = [("Compte", [f"{k} : {v}" for k, v in export["compte"].items()]),
             ("Profil", [f"{k} : {v if v not in (None, '') else '—'}" for k, v in export["profil"].items()]),
             ("Consentements", [f"{c['created_at'][:16]} : {c['kind']} = {'oui' if c['granted'] else 'non'}"
                                for c in export["consentements"]])]
    conv = []
    for s in export["conversations"]:
        conv.append(f"• {s['title']} ({s['created_at'][:10]})")
        conv += [f"{'Vous' if m['role'] == 'user' else 'CorIA'} : {m['content']}" for m in s["messages"]]
    blocs.append(("Conversations", conv))
    blocs.append(("Issues d'orientation", [f"{o['created_at'][:10]} : {NOMS_ISSUES[o['issue']]}" for o in export["issues_orientation"]]))
    blocs.append(("Demandes d'ECG", [f"{r['created_at'][:10]} : {r['statut']} — {r['motif']}" for r in export["demandes_ecg"]]))
    blocs.append(("ECG importés", [f"{r['created_at'][:10]} : {r['format']}, qualité {r['qc_statut']}, SHA-256 {r['sha256'][:16]}…" for r in export["ecg"]]))
    blocs.append(("Prédictions", [f"{p['created_at'][:10]} : modèle {p['modele']}, positifs {', '.join(p['positifs']) or 'aucun'}" for p in export["predictions"]]))
    blocs.append(("Journal de symptômes", [f"{s['created_at'][:10]} : {s['type']} {s['intensite']}/10 {', '.join(s['contexte'] or [])} {s['note']}" for s in export["journal_symptomes"]]))
    return _doc("Toutes mes données CorIA", blocs)
