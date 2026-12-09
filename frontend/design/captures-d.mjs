// Captures de la maquette D (direction de design) : node design/captures-d.mjs <dossier> [url]
// Nécessite le serveur de développement Vite (npm run dev) : la maquette est servie sur /prototype-d/.
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const { chromium } = await import(pathToFileURL(path.resolve('node_modules/playwright/index.mjs')).href)
const DOSSIER = process.argv[2]
const BASE = process.argv[3] ?? 'http://127.0.0.1:5173/prototype-d/index.html?capture'
const FORMATS = { mobile: { width: 390, height: 844 }, tablette: { width: 834, height: 1112 }, ordinateur: { width: 1440, height: 900 } }
const ECRANS = [['01-accueil', '#/'], ['02-aujourdhui', '#/aujourdhui'], ['03-coria', '#/coria'], ['04-resultat', '#/ecg'], ['05-suivi', '#/suivi']]
const erreurs = []

const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })

async function page(format, prefs = {}) {
  const ctx = await nav.newContext({ viewport: FORMATS[format], deviceScaleFactor: 1, hasTouch: format === 'mobile', isMobile: format === 'mobile' })
  await ctx.addInitScript((p) => localStorage.setItem('coria-d.prefs', JSON.stringify(p)), { theme: 'clair', texte: 'normal', facile: false, mouvement: false, ...prefs })
  const p = await ctx.newPage()
  p.on('console', (m) => m.type() === 'error' && erreurs.push(`${format} ${p.url()} : ${m.text()}`))
  p.on('pageerror', (e) => erreurs.push(`${format} ${p.url()} : ${e.message}`))
  return p
}

async function attendre3D(p) {
  await p.mouse.move(300, 300)
  await p.waitForSelector('.coeur-canvas', { timeout: 20000 }).catch(() => {})
  await p.waitForSelector('.scene-poster.cache', { timeout: 20000 }).catch(() => {})
  await p.waitForTimeout(1200)
}

const nom = (n) => path.join(DOSSIER, `${n}.png`)
for (const theme of ['clair', 'dark']) {
  for (const format of Object.keys(FORMATS)) {
    const p = await page(format, { theme })
    for (const [n, h] of ECRANS) {
      await p.goto(BASE + h)
      await p.waitForLoadState('networkidle')
      if (n === '01-accueil' && format === 'ordinateur') await attendre3D(p)
      else await p.waitForTimeout(500)
      await p.screenshot({ path: nom(`${n}-${format}-${theme === 'dark' ? 'sombre' : 'clair'}`), fullPage: format !== 'mobile' })
    }
    await p.context().close()
  }
}

// Interactions et états (ordinateur, clair sauf mention)
const p = await page('ordinateur')
await p.goto(BASE + '#/'); await attendre3D(p)
await p.getByRole('button', { name: 'Ventricule gauche' }).click(); await p.waitForTimeout(900)
await p.screenshot({ path: nom('10-coeur-ventricule-gauche'), fullPage: false })
await p.getByRole('button', { name: 'Nœud sinusal' }).click(); await p.waitForTimeout(900)
await p.screenshot({ path: nom('11-coeur-noeud-sinusal'), fullPage: false })
await p.goto(BASE + '#/coria'); await p.waitForTimeout(400)
await p.getByLabel('Votre message').fill('Au repos, souvent après un café.')
await p.getByRole('button', { name: 'Envoyer' }).click(); await p.waitForTimeout(500)
await p.screenshot({ path: nom('12-chat-ecrit'), fullPage: true })
await p.goto(BASE + '#/suivi'); await p.waitForTimeout(400)
await p.getByRole('button', { name: 'Ajouter une mesure' }).first().click()
await p.getByRole('button', { name: 'Enregistrer' }).click(); await p.waitForTimeout(200)
await p.screenshot({ path: nom('13-modale-erreur'), fullPage: false })
await p.getByLabel('Le plus grand chiffre').fill('186'); await p.getByLabel('Le plus petit chiffre').fill('112'); await p.waitForTimeout(200)
await p.screenshot({ path: nom('14-modale-valeur-elevee'), fullPage: false })
await p.keyboard.press('Escape')
for (const etat of ['chargement', 'vide', 'erreur']) {
  await p.goto(BASE.replace('?capture', `?capture&etat=${etat}`) + '#/aujourdhui'); await p.waitForTimeout(400)
  await p.screenshot({ path: nom(`15-etat-${etat}`), fullPage: true })
  if (etat === 'chargement') { await p.goto(BASE.replace('?capture', '?capture&etat=chargement') + '#/ecg'); await p.waitForTimeout(400); await p.screenshot({ path: nom('16-analyse-en-cours'), fullPage: true }) }
}
await p.context().close()

const f = await page('mobile', { facile: true, texte: 'grand' })
await f.goto(BASE + '#/aujourdhui'); await f.waitForTimeout(400)
await f.screenshot({ path: nom('17-lecture-facile-mobile'), fullPage: false })
await f.goto(BASE + '#/'); await f.waitForTimeout(400)
await f.screenshot({ path: nom('18-accueil-mobile-repli'), fullPage: false })
await f.context().close()

await nav.close()
console.log(erreurs.length ? `ERREURS :\n${[...new Set(erreurs)].join('\n')}` : 'aucune erreur console')
