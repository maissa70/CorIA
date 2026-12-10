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

/* ------------------------------------------------------------------------------------------
   Lecture côté navigateur pour l'étape « Vérifier les réglages » : fréquence d'échantillonnage
   (avec sa source), nombre de points, aperçu de la dérivation II et unité probable.
   Confort seulement : rien n'est envoyé ni décidé ici, le serveur refait tout le contrôle.
   ------------------------------------------------------------------------------------------ */

const DUREES_STANDARD = { 1000: 100, 2500: 250, 5000: 500, 10000: 1000 } // points sur 10 s → Hz

/** Fréquence estimée quand le fichier ne la donne pas : seulement pour un enregistrement standard de 10 s. */
function estimerFs(points) {
  const fs = DUREES_STANDARD[points]
  return fs ? { fs, source: 'estimee' } : { fs: null, source: null }
}

/** Unité probable d'après l'amplitude crête à crête (un ECG en mV dépasse rarement 10). */
function uniteProbable(valeurs) {
  if (!valeurs?.length) return null
  let lo = Infinity, hi = -Infinity
  for (const v of valeurs) { if (v < lo) lo = v; if (v > hi) hi = v }
  return { unite: hi - lo > 20 ? 'µV' : 'mV', min: lo, max: hi }
}

function lireCsv(texte) {
  const lignes = texte.split(/\r?\n/).filter((l) => l.trim())
  if (lignes.length < 2) return null
  const premiere = lignes[0]
  const sep = [';', '\t', ','].reduce((m, s) => (premiere.split(s).length > premiere.split(m).length ? s : m), ',')
  const virguleDecimale = sep !== ',' && /\d,\d/.test(lignes[1])
  const entete = /[a-z]/i.test(premiere) ? premiere.split(sep).map((c) => c.trim().replace(/^"|"$/g, '')) : null
  const donnees = entete ? lignes.slice(1) : lignes
  const iTemps = entete ? entete.findIndex((c) => /^(t|time|temps|secondes?|seconds?|s)$/i.test(c)) : -1
  let iII = entete ? entete.findIndex((c) => c.toUpperCase() === 'II') : -1
  if (iII < 0) iII = iTemps === 0 ? 2 : 1
  const nombre = (x) => Number.parseFloat(virguleDecimale ? x.replace(',', '.') : x)
  const temps = [], ii = []
  for (const l of donnees) {
    const c = l.split(sep)
    if (iTemps >= 0) temps.push(nombre(c[iTemps]))
    ii.push(nombre(c[iII]))
  }
  const points = donnees.length
  let fs = null, source = null
  if (temps.length > 2) {
    const pas = []
    for (let k = 1; k < Math.min(temps.length, 200); k++) pas.push(temps[k] - temps[k - 1])
    pas.sort((a, b) => a - b)
    const dt = pas[Math.floor(pas.length / 2)]
    if (dt > 0) { fs = Math.round(1 / dt); source = 'temps' }
  }
  if (!fs) ({ fs, source } = estimerFs(points))
  return { fs, source, points, derivations: entete ? entete.length - (iTemps >= 0 ? 1 : 0) : lignes[0].split(sep).length, ii: ii.filter(Number.isFinite) }
}

function lireNpy(tampon) {
  const octets = new Uint8Array(tampon)
  if (octets[0] !== 0x93 || String.fromCharCode(...octets.slice(1, 6)) !== 'NUMPY') return null
  const v = octets[6]
  const lgEntete = v >= 2 ? new DataView(tampon).getUint32(8, true) : new DataView(tampon).getUint16(8, true)
  const debut = v >= 2 ? 12 : 10
  const entete = new TextDecoder().decode(octets.slice(debut, debut + lgEntete))
  const descr = entete.match(/'descr':\s*'([^']+)'/)?.[1]
  const forme = entete.match(/'shape':\s*\(([^)]*)\)/)?.[1].split(',').map((x) => Number.parseInt(x, 10)).filter(Number.isFinite)
  const fortran = /'fortran_order':\s*True/.test(entete)
  const Types = { '<f4': Float32Array, '<f8': Float64Array, '<i2': Int16Array, '<i4': Int32Array }
  if (!Types[descr] || forme?.length !== 2) return null
  const T = Types[descr]
  const donnees = new T(tampon.slice(debut + lgEntete))
  const [a, b] = forme
  const parLignes = a === 12 // (12, N) sinon (N, 12)
  const points = parLignes ? b : a
  const ii = []
  for (let k = 0; k < points; k++) {
    // élément [dérivation 1, k] ou [k, dérivation 1] selon la forme et l'ordre mémoire
    const idx = parLignes ? (fortran ? 1 + k * a : b + k) : (fortran ? k + a : k * b + 1)
    ii.push(Number(donnees[idx]))
  }
  return { ...estimerFs(points), points, derivations: parLignes ? a : b, ii }
}

async function lireWfdb(hea, dat) {
  const lignes = (await hea.text()).split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  const [, nsig, fsBrut, nsamp] = lignes[0].split(/\s+/)
  const fs = Number.parseFloat(String(fsBrut).split('/')[0])
  const n = Number.parseInt(nsig, 10)
  const points = Number.parseInt(nsamp, 10)
  const signaux = lignes.slice(1, 1 + n).map((l) => l.split(/\s+/))
  let ii = []
  const iII = Math.max(0, signaux.findIndex((s) => (s[8] ?? s.at(-1) ?? '').toUpperCase() === 'II'))
  // Aperçu seulement pour le format 16 bits entrelacé (le plus courant)
  if (signaux.length === n && signaux.every((s) => s[1] === '16') && dat) {
    const gain = Number.parseFloat(String(signaux[iII][2] ?? '200').split(/[/(]/)[0]) || 200
    const brut = new Int16Array(await dat.arrayBuffer())
    for (let k = 0; k < Math.min(points || brut.length / n, brut.length / n); k++) ii.push(brut[k * n + iII] / gain)
  }
  return { fs: Number.isFinite(fs) ? fs : null, source: Number.isFinite(fs) ? 'entete' : null, points: Number.isFinite(points) ? points : null, derivations: n, ii }
}

/** Lit le fichier choisi : { fs, source ('temps' | 'entete' | 'estimee' | null), points, derivations, apercu, unite }. */
export async function lireFichierEcg(fichiers, format) {
  try {
    const liste = Array.from(fichiers)
    let r = null
    if (format === 'csv') r = lireCsv(await liste[0].text())
    else if (format === 'npy') r = lireNpy(await liste[0].arrayBuffer())
    else if (format === 'wfdb') r = await lireWfdb(liste.find((f) => f.name.toLowerCase().endsWith('.hea')), liste.find((f) => f.name.toLowerCase().endsWith('.dat')))
    if (!r) return null
    // Aperçu : 10 premières secondes de la dérivation II, ramenées à 600 points au plus
    const n = r.fs ? Math.min(r.ii.length, Math.round(r.fs * 10)) : Math.min(r.ii.length, 1000)
    const pas = Math.max(1, Math.floor(n / 600))
    const apercu = []
    for (let k = 0; k < n; k += pas) apercu.push(r.ii[k])
    return { fs: r.fs, source: r.source, points: r.points, derivations: r.derivations, apercu, unite: uniteProbable(r.ii.slice(0, n)) }
  } catch {
    return null
  }
}
