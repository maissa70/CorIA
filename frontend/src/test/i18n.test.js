import { expect, it } from 'vitest'
import { LANGUES, setLangue, t } from '../lib/i18n.js'

it('traduit avec paramètres et retombe sur la clé', () => {
  expect(t('demande.texte', { date: '12/12' })).toContain('12/12')
  expect(t('cle.inconnue')).toBe('cle.inconnue')
})
it('structure prête pour une langue RTL', () => {
  setLangue('fr')
  expect(document.documentElement.dir).toBe('ltr')
  expect(LANGUES.fr.dir).toBe('ltr')
})
