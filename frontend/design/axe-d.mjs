// Audit axe-core (WCAG 2.2 AA) de la maquette D : node design/axe-d.mjs
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const imp = (m) => import(pathToFileURL(path.resolve('node_modules', m)).href)
const { chromium } = await imp('playwright/index.mjs')
const { default: AxeBuilder } = await imp('@axe-core/playwright/dist/index.mjs')
const BASE = process.argv[2] ?? 'http://127.0.0.1:5173/prototype-d/index.html'
const nav = await chromium.launch()
let total = 0
for (const theme of ['clair', 'dark']) {
  for (const [vw, vh] of [[1440, 900], [390, 844]]) {
    for (const facile of [false, true]) {
      const ctx = await nav.newContext({ viewport: { width: vw, height: vh } })
      await ctx.addInitScript((p) => localStorage.setItem('coria-d.prefs', JSON.stringify(p)), { theme, facile, mouvement: false })
      const p = await ctx.newPage()
      for (const [h, q] of [['#/', ''], ['#/aujourdhui', ''], ['#/aujourdhui', '&etat=vide'], ['#/coria', ''], ['#/ecg', ''], ['#/ecg', '&etat=chargement'], ['#/suivi', ''], ['#/moi', '']]) {
        await p.goto(`${BASE}?capture${q}${h}`); await p.waitForTimeout(500)
        if (h === '#/suivi' && !facile) { await p.getByRole('button', { name: 'Ajouter une mesure' }).first().click(); await p.waitForTimeout(300) }
        const r = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
        for (const v of r.violations) { total++; console.log(`${theme} ${vw}px facile=${facile} ${h}${q} : ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' → ' + (n.any[0]?.message ?? '')).join(' | ')}`) }
      }
      await ctx.close()
    }
  }
}
await nav.close()
console.log(`violations : ${total}`)
