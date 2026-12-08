// Structure i18n prête pour l'arabe (RTL). Seul le français est fourni pour l'instant.
// Si l'arabe est ajouté plus tard : arabe standard moderne (fusha), jamais le dialecte tunisien.
import { fr } from './i18n.fr.js'

export const LANGUES = { fr: { dict: fr, dir: 'ltr', nom: 'Français' } }
let courante = 'fr'

export function setLangue(code) {
  if (!LANGUES[code]) return
  courante = code
  document.documentElement.lang = code
  document.documentElement.dir = LANGUES[code].dir
}

/** t('nav.dashboard') ; remplace {nom} par params.nom. Clé absente : la clé elle-même. */
export function t(cle, params = {}) {
  const val = cle.split('.').reduce((o, k) => (o ? o[k] : undefined), LANGUES[courante].dict)
  if (typeof val !== 'string') return cle
  return val.replace(/\{(\w+)\}/g, (_, k) => (params[k] ?? `{${k}}`))
}
