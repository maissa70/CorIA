// Explorateur du cœur : scène 3D différée + équivalent HTML complet (liste de zones et panneau).
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ZONES } from './data.js'
import { Icon } from './ui.jsx'
import { usePrefs } from './prefs.jsx'

const Heart3D = lazy(() => import('./Heart3D.jsx'))
const posters = import.meta.glob('./assets/coeur-*.webp', { eager: true, query: '?url', import: 'default' })

function webgl() {
  try { const c = document.createElement('canvas'); return Boolean(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

/** Décision D28 : 3D complète sur ordinateur capable ; sinon image fixe, avec 3D allégée à la demande. */
export function capacites() {
  if (typeof window === 'undefined' || !webgl()) return 'aucune'
  const mobile = window.innerWidth < 900 || window.matchMedia?.('(pointer: coarse)').matches
  const faible = (navigator.hardwareConcurrency ?? 4) < 4 || (navigator.deviceMemory ?? 4) < 2 || navigator.connection?.saveData
  return mobile || faible ? 'legere' : 'complete'
}

/** Un battement ECG dont l'onde liée à la zone est mise en évidence. */
function OndeLiee({ zone }) {
  const segments = { P: 'M10 60 L40 60 Q52 40 64 60 L84 60', QRS: 'M84 60 L92 68 L102 12 L112 76 L120 60', T: 'M120 60 L148 58 Q168 30 188 60 L230 60' }
  const actives = { sinus: ['P'], od: ['P'], og: ['P'], vd: ['QRS'], vg: ['QRS', 'T'] }[zone] ?? []
  return (
    <figure className="onde">
      <svg viewBox="0 0 240 84" aria-hidden="true">
        {Object.entries(segments).map(([k, d]) => (
          <path key={k} d={d} fill="none" strokeWidth={actives.includes(k) ? 3.5 : 2} stroke={actives.includes(k) ? 'var(--accent)' : 'var(--text-3)'} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        <text x="52" y="82" textAnchor="middle">P</text><text x="102" y="82" textAnchor="middle">QRS</text><text x="168" y="82" textAnchor="middle">T</text>
      </svg>
      <figcaption className="sr-only">Sur l’ECG : {actives.join(' et ')}</figcaption>
    </figure>
  )
}

export default function HeartExplorer({ variante = 'hero', titreListe = 'Explorer le cœur' }) {
  const { prefs } = usePrefs()
  const scene = useRef(null)
  const [selection, setSelection] = useState(null)
  const [mode] = useState(capacites)
  const [charger, setCharger] = useState(false)
  const [pret, setPret] = useState(false)
  const [visible, setVisible] = useState(true)
  const [onglet, setOnglet] = useState(!document.hidden)
  const [mouvementOS, setMouvementOS] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const mouvement = mouvementOS && prefs.mouvement && !prefs.facile
  const zone = ZONES.find((z) => z.id === selection)
  const poster = posters[`./assets/coeur-${prefs.theme === 'dark' ? 'sombre' : 'clair'}.webp`] ?? posters['./assets/coeur-clair.webp']

  // Chargement différé : premier geste de l'utilisateur.
  useEffect(() => {
    if (mode !== 'complete' || charger) return undefined
    const go = () => setCharger(true)
    const evts = ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart']
    evts.forEach((e) => window.addEventListener(e, go, { once: true, passive: true }))
    // sinon, après 6 s : jamais pendant le chargement initial (décision D28)
    const id = setTimeout(() => (window.requestIdleCallback ?? ((f) => f()))(go), 6000)
    return () => { evts.forEach((e) => window.removeEventListener(e, go)); clearTimeout(id) }
  }, [mode, charger])

  // Rendu suspendu hors écran et onglet masqué.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.05 })
    if (scene.current) io.observe(scene.current)
    const vis = () => setOnglet(!document.hidden)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mqf = () => setMouvementOS(!mq.matches)
    document.addEventListener('visibilitychange', vis)
    mq.addEventListener('change', mqf)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis); mq.removeEventListener('change', mqf) }
  }, [])

  const choisir = (id) => setSelection((s) => (s === id ? null : id))

  return (
    <div className={`explorateur explorateur-${variante}${selection ? ' a-selection' : ''}`}>
      <div className="scene" ref={scene}>
        {poster && <img className={`scene-poster${pret ? ' cache' : ''}`} src={poster} alt="" width="640" height="640" decoding="async" />}
        {!poster && <div className={`scene-poster scene-poster-vide${pret ? ' cache' : ''}`} aria-hidden="true" />}
        {charger && mode !== 'aucune' && (
          <Suspense fallback={null}>
            <Heart3D selection={selection} onChoisir={setSelection} actif={visible && onglet} mouvement={mouvement}
              leger={mode === 'legere'} onPret={() => setPret(true)} />
          </Suspense>
        )}
        {mode === 'legere' && !charger && (
          <button type="button" className="btn btn-secondary scene-activer" onClick={() => setCharger(true)}>
            <Icon name="heart" /> Voir le cœur en 3D
          </button>
        )}
        {zone && <span className="scene-etiquette" aria-hidden="true">{zone.nom}</span>}
      </div>

      <div className="explorateur-commandes">
        <p className="t-eyebrow" id={`liste-${variante}`}>{titreListe}</p>
        <ul className="zones" aria-labelledby={`liste-${variante}`}>
          {ZONES.map((z) => (
            <li key={z.id}>
              <button type="button" className="zone" aria-pressed={selection === z.id} onClick={() => choisir(z.id)}>
                <span className="zone-point" aria-hidden="true" />{z.nom}
              </button>
            </li>
          ))}
        </ul>
        <div className="panneau" aria-live="polite">
          {zone ? (
            <div className="panneau-corps" key={zone.id}>
              <p className="t-eyebrow">{zone.court}</p>
              <h3 className="t-h2">{zone.nom}</h3>
              <p className="t-body">{zone.texte}</p>
              <div className="panneau-ecg"><OndeLiee zone={zone.id} /><p className="t-small">{zone.ecg}</p></div>
              <button type="button" className="btn btn-quiet" onClick={() => setSelection(null)}><Icon name="left" /> Revenir à la vue d’ensemble</button>
            </div>
          ) : (
            <p className="t-small panneau-invite">Choisissez une partie du cœur{mode !== 'aucune' ? ', ici ou directement sur le modèle,' : ''} pour découvrir son rôle en deux phrases.</p>
          )}
        </div>
      </div>
    </div>
  )
}
