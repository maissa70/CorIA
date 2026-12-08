// Contrôle côté navigateur (confort seulement : le backend reste la seule vraie barrière).

export const MESSAGE_REFUS =
  "Ce fichier n'est pas un ECG numérique. Formats acceptés : CSV, WFDB (.hea + .dat) ou NPY. " +
  "Demandez le fichier numérique au centre où vous avez fait l'examen."
export const ACCEPT = '.csv,.npy,.hea,.dat'
export const MAX_MO = 20

const ext = (nom) => {
  const i = nom.lastIndexOf('.')
  return i < 0 ? '' : nom.slice(i).toLowerCase()
}

/** Renvoie { ok, erreur, format } pour une liste de File (1 fichier, ou la paire .hea + .dat). */
export function verifierFichiers(fichiers) {
  const liste = Array.from(fichiers ?? [])
  if (liste.length === 0) return { ok: false, erreur: 'Choisissez un fichier ECG.' }
  if (liste.length > 2) return { ok: false, erreur: MESSAGE_REFUS }
  const exts = liste.map((f) => ext(f.name))
  if (exts.some((e) => !['.csv', '.npy', '.hea', '.dat'].includes(e))) return { ok: false, erreur: MESSAGE_REFUS }
  const trop = liste.find((f) => f.size > MAX_MO * 1024 * 1024)
  if (trop) return { ok: false, erreur: `Le fichier dépasse ${MAX_MO} Mo. Demandez une version plus légère (10 secondes suffisent).` }
  if (liste.some((f) => f.size === 0)) return { ok: false, erreur: 'Le fichier est vide. Choisissez un autre fichier.' }
  const set = new Set(exts)
  if (liste.length === 1 && set.has('.csv')) return { ok: true, format: 'csv' }
  if (liste.length === 1 && set.has('.npy')) return { ok: true, format: 'npy' }
  if (liste.length === 2 && set.has('.hea') && set.has('.dat')) return { ok: true, format: 'wfdb' }
  if (set.has('.hea') || set.has('.dat'))
    return { ok: false, erreur: 'Un ECG WFDB se compose de deux fichiers : sélectionnez ensemble le .hea et le .dat.' }
  return { ok: false, erreur: MESSAGE_REFUS }
}
