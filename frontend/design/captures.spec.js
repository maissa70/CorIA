import { expect, test } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const CSV = path.join(ICI, '..', 'e2e', 'ecg_test_100hz.csv')
const DOSSIER = path.join(ICI, '..', '..', 'docs', 'design', process.env.CAPTURES ?? 'avant')
const mdp = 'motdepasse-solide-42'
const TAILLES = { mobile: { width: 390, height: 844 }, ordinateur: { width: 1440, height: 900 } }

async function capturer(page, nom, attente) {
  for (const [format, taille] of Object.entries(TAILLES)) {
    await page.setViewportSize(taille)
    await page.waitForTimeout(attente ?? 400)
    await page.screenshot({ path: path.join(DOSSIER, `${nom}-${format}.png`), fullPage: true })
  }
}

async function visiter(page, url, nom, attente) {
  await page.goto(url)
  await page.waitForLoadState('networkidle')
  await capturer(page, nom, attente)
}

async function importer(page) {
  await page.goto('/espace/ecg/import')
  await page.getByTestId('input-ecg').setInputFiles(CSV)
  await expect(page.getByText('2. Vérifiez les réglages')).toBeVisible()
  await page.getByRole('button', { name: 'Analyser mon ECG' }).click()
  await expect(page).toHaveURL(/\/espace\/ecg\/\d+$/, { timeout: 90_000 })
  await expect(page.getByTestId('resume-resultat')).toBeVisible()
  return page.url()
}

test('captures de tous les écrans', async ({ page }) => {
  await page.setViewportSize(TAILLES.ordinateur)
  await visiter(page, '/', '01-accueil-public', 1500)
  await visiter(page, '/connexion', '02-connexion')
  await visiter(page, '/inscription', '03-inscription')

  await page.getByLabel('Prénom (facultatif)').fill('Sara')
  await page.getByLabel('Adresse e-mail').fill(`sara.${Date.now()}@exemple.tn`)
  await page.getByLabel('Mot de passe', { exact: true }).fill(mdp)
  await page.getByLabel('Confirmer le mot de passe').fill(mdp)
  await page.getByText("J'accepte que CorIA traite mes données de santé").click()
  await page.getByText("J'accepte que mes messages").click()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page).toHaveURL(/\/espace$/)
  await capturer(page, '04-tableau-de-bord-vide')

  await page.goto('/espace/assistant')
  await capturer(page, '05-chat-vide')
  const champ = page.getByLabel('Votre message')
  for (const m of ['J’ai des palpitations le soir', 'Depuis deux jours', 'Au repos, après un café']) {
    await champ.fill(m)
    await page.getByRole('button', { name: 'Envoyer' }).click()
    await expect(page.getByTestId('chat-log')).toContainText(m)
  }
  await expect(page.getByTestId('demande-ecg')).toBeVisible()
  await capturer(page, '06-chat-demande-ecg')

  await visiter(page, '/espace', '07-tableau-de-bord-demande')
  await page.goto('/espace/ecg/import')
  await capturer(page, '08-import-etape1')
  await page.getByTestId('input-ecg').setInputFiles(CSV)
  await expect(page.getByText('2. Vérifiez les réglages')).toBeVisible()
  await capturer(page, '09-import-etape2')
  await page.getByRole('button', { name: 'Analyser mon ECG' }).click()
  await expect(page).toHaveURL(/\/espace\/ecg\/\d+$/, { timeout: 90_000 })
  await expect(page.getByTestId('resume-resultat')).toBeVisible()
  await page.waitForTimeout(2500)
  await capturer(page, '10-resultat-ecg')

  await importer(page)
  await visiter(page, '/espace/ecg/comparer', '11-comparaison')
  await visiter(page, '/espace/journal', '12-journal')
  await visiter(page, '/espace/chronologie', '13-chronologie')
  await visiter(page, '/espace', '14-tableau-de-bord-rempli')
  await visiter(page, '/espace/profil', '15-profil')
  await visiter(page, '/espace/urgence', '16-fiche-urgence')
  await visiter(page, '/page-inconnue', '17-page-introuvable')

  await page.goto('/espace/assistant')
  const nouvelle = page.getByRole('button', { name: /Nouvelle/ })
  if (await nouvelle.count()) await nouvelle.first().click()
  await page.getByLabel('Votre message').fill("J'ai une douleur thoracique intense qui irradie dans le bras gauche")
  await page.getByRole('button', { name: 'Envoyer' }).click()
  await page.waitForTimeout(800)
  await capturer(page, '18-urgence-190')
})
