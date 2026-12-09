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

/** Date JS depuis un ISO du backend (sans fuseau = UTC). */
export const versDate = (iso) => new Date(iso.endsWith('Z') || iso.includes('+') ? iso : `${iso}Z`)

export const heure = (iso) => (iso ? versDate(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '')

/** « Aujourd'hui · 14:32 », « Hier · 18:20 » ou « 12 déc. · 09:10 ». */
export function quand(iso) {
  if (!iso) return ''
  const d = versDate(iso)
  const j = new Date()
  const jour = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const ecart = Math.round((jour(j) - jour(d)) / 86400000)
  const lib = ecart === 0 ? 'Aujourd’hui' : ecart === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
  return `${lib} · ${heure(iso)}`
}

export const PERIODES = { '7j': ['7 jours', 7], '30j': ['30 jours', 30], '3m': ['3 mois', 92], '1a': ['1 an', 366] }

/** Garde les points dont la date ISO tombe dans la période (jours). */
export function dansPeriode(liste, jours, cle = 'date') {
  const limite = Date.now() - jours * 86400000
  return liste.filter((x) => x[cle] && versDate(x[cle]).getTime() >= limite)
}
