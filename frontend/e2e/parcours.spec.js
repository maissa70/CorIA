import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ICI = path.dirname(fileURLToPath(import.meta.url))
const CSV = path.join(ICI, 'ecg_test_100hz.csv')
const PNG = { name: 'photo-ecg.png', mimeType: 'image/png', buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]) }
const mdp = 'motdepasse-solide-42'
const CAPTURES = path.join(ICI, '..', '..', 'docs', 'captures')
const capture = (page, nom) => page.screenshot({ path: path.join(CAPTURES, `${nom}.png`), fullPage: false })

async function inscrire(page, email) {
  await page.goto('/inscription')
  await page.getByLabel('Prénom (facultatif)').fill('Sara')
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(mdp)
  await page.getByLabel('Confirmer le mot de passe').fill(mdp)
  await page.getByText("J'accepte que CorIA traite mes données de santé").click()
  await page.getByText("J'accepte que mes messages").click()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page).toHaveURL(/\/espace$/)
}

async function auditAxe(page, nom) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
  const graves = r.violations.filter((v) => ['serious', 'critical'].includes(v.impact))
  expect(graves.map((v) => `${nom} : ${v.id} : ${v.nodes.slice(0, 4).map((n) => `${n.target} → ${n.any[0]?.message ?? ""}`).join(" | ")}`)).toEqual([])
}

test('inscription → chat → demande d’ECG → déconnexion → reconnexion → demande visible → import → résultat', async ({ page }) => {
  const email = `sara.${Date.now()}@exemple.tn`
  await page.goto('/')
  await auditAxe(page, 'accueil')
  await capture(page, 'accueil')
  await inscrire(page, email)

  await page.getByRole('link', { name: 'Assistant' }).first().click()
  const champ = page.getByLabel('Votre message')
  for (const m of ['J’ai des palpitations le soir', 'Depuis deux jours', 'Au repos, après un café']) {
    await champ.fill(m)
    await page.getByRole('button', { name: 'Envoyer' }).click()
    await expect(page.getByTestId('chat-log')).toContainText(m)
  }
  await expect(page.getByTestId('synthese')).toContainText('Un ECG est conseillé')
  await expect(page.getByTestId('demande-ecg')).toBeVisible()
  await expect(page.getByTestId('badge-ecg')).toBeVisible()
  await auditAxe(page, 'assistant')
  await capture(page, 'assistant')

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill(email)
  await page.getByLabel('Mot de passe').fill(mdp)
  await page.getByRole('button', { name: 'Se connecter' }).click()

  // rappel à la connexion + carte en haut du tableau de bord + badge
  await expect(page.getByTestId('rappel-ecg')).toContainText('est en attente')
  await page.getByRole('button', { name: 'Plus tard' }).click()
  await expect(page.getByTestId('demande-ecg')).toBeVisible()
  await expect(page.getByTestId('badge-ecg')).toBeVisible()
  await auditAxe(page, 'tableau de bord')
  await capture(page, 'tableau-de-bord')

  await page.getByTestId('demande-ecg').getByRole('link', { name: 'Importer mon ECG' }).click()
  await page.getByTestId('input-ecg').setInputFiles(CSV)
  await expect(page.getByText('2. Vérifiez les réglages')).toBeVisible()
  await auditAxe(page, 'import')
  await page.getByRole('button', { name: 'Analyser mon ECG' }).click()
  await expect(page).toHaveURL(/\/espace\/ecg\/\d+$/, { timeout: 60_000 })
  await expect(page.getByTestId('resume-resultat')).toContainText('En bref')
  await expect(page.getByTestId('badge-ecg')).toHaveCount(0)
  await expect(page.getByRole('img', { name: /12 dérivations/ })).toBeVisible()
  await auditAxe(page, 'résultat')
  await capture(page, 'resultat')

  // la conversation d'origine a repris avec le contexte
  await page.getByRole('link', { name: 'Assistant' }).first().click()
  await expect(page.getByTestId('chat-log')).toContainText('Vous avez importé l’ECG que je vous avais demandé'.replace('’', "'"))
})

test('refus d’un fichier image (front puis backend)', async ({ page }) => {
  await inscrire(page, `img.${Date.now()}@exemple.tn`)
  await page.goto('/espace/ecg/import')
  await page.getByTestId('input-ecg').setInputFiles(PNG)
  await expect(page.getByTestId('erreur-import')).toContainText("Ce fichier n'est pas un ECG numérique")
  // image renommée en .csv : seul le backend peut la détecter
  await page.getByTestId('input-ecg').setInputFiles({ ...PNG, name: 'faux.csv', mimeType: 'text/csv' })
  await page.getByRole('button', { name: 'Analyser mon ECG' }).click()
  await expect(page.getByTestId('erreur-import')).toContainText('Demandez le fichier numérique')
})

test('mode Lecture facile : activable en un clic, mémorisé, gros texte, sans animation ni 3D', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('toggle-easy').click()
  await expect(page.locator('html')).toHaveAttribute('data-easy', 'true')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-easy', 'true')
  const taille = await page.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize))
  expect(taille).toBeGreaterThanOrEqual(20)
  await expect(page.locator('canvas')).toHaveCount(0)
  await expect(page.locator('.hero-visual img')).toBeVisible()
  const anime = await page.evaluate(() => getComputedStyle(document.querySelector('.ecg-line path')).animationName)
  expect(anime).toBe('none')
  await auditAxe(page, 'accueil lecture facile')
  await capture(page, 'lecture-facile')
})
