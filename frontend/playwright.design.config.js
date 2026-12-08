import base from './playwright.config.js'

// Captures d'écran pour l'audit de design (non lancé par `npm run e2e`).
export default { ...base, testDir: './design', timeout: 240_000 }
