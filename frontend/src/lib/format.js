export const dateCourte = (iso) =>
  iso ? new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }) : ''

export const dateLongue = (iso) =>
  iso ? new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`).toLocaleString('fr-FR', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''

export const NOMS_CLASSES = {
  NORM: 'Aucune anomalie majeure repérée',
  MI: 'Infarctus du myocarde (signes évocateurs)',
  STTC: 'Anomalies ST/T',
  CD: 'Trouble de la conduction',
  HYP: 'Hypertrophie',
}

export const ISSUES = {
  benin: 'Pas de signe d’alerte, pas d’examen nécessaire pour l’instant',
  ecg_conseille: 'Un ECG est conseillé',
  urgence: 'Urgence : appel du 190 conseillé',
}

export const pct = (v) => (v == null ? '—' : `${Math.round(v * 100)} %`)
