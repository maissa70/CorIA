import { Component, lazy, Suspense, useEffect, useRef, useState } from 'react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { ZONES } from '../lib/coeur.js'
import EcgLine from './EcgLine.jsx'
import Icon from './Icon.jsx'

const Heart3D = lazy(() => import('./Heart3D.jsx'))
const POSTER = '/images/coeur-3d.webp'

export function webglDisponible() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

const mouvementReduit = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const appareilModeste = () => {
  const mobile = window.innerWidth < 900 || !!window.matchMedia?.('(pointer: coarse)').matches
  return mobile || (navigator.hardwareConcurrency ?? 4) < 4 || (navigator.deviceMemory ?? 4) < 2 || !!navigator.connection?.saveData
}

/** La 3D s'affiche d'elle-même seulement si WebGL est disponible, hors Lecture facile, sans « réduire les animations »
 *  et sur un appareil assez puissant. Sinon : image fixe, et un bouton pour l'afficher à la demande. */
export function peutAfficher3D({ easy }) {
  if (typeof window === 'undefined' || easy) return false
  if (mouvementReduit() || appareilModeste()) return false
  return webglDisponible()
}

class Repli extends Component {
  state = { erreur: false }
  static getDerivedStateFromError() { return { erreur: true } }
  componentDidCatch() { this.props.onErreur?.() }
  render() { return this.state.erreur ? null : this.props.children }
}

const ECG_FOND = 'M0 60 h60 l8 -10 l8 10 h14 l6 10 l9 -52 l9 62 l6 -20 h18 q10 -18 20 0 h40 l8 -10 l8 10 h14 l6 10 l9 -52 l9 62 l6 -20 h18 q10 -18 20 0 h40 l8 -10 l8 10 h14 l6 10 l9 -52 l9 62 l6 -20 h18 q10 -18 20 0 h60'

/**
 * Scène du cœur : image fixe immédiate, puis cœur 3D chargé en différé (premier geste ou délai).
 * Les zones restent utilisables au clavier par des boutons HTML ; le canvas est masqué aux lecteurs d'écran.
 */
export function HeartStage({ bpm = null, delai = 1500, legende = true, className = '' }) {
  const { prefs } = usePrefs()
  const [charger, setCharger] = useState(false)
  const [pret, setPret] = useState(false)
  const [echec, setEchec] = useState(false)
  const [selection, setSelection] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [visible, setVisible] = useState(true)
  const [ongletVisible, setOngletVisible] = useState(true)
  const ref = useRef(null)
  const auto = peutAfficher3D(prefs)
  const possible = !prefs.easy && typeof window !== 'undefined' && webglDisponible()

  useEffect(() => {
    if (!auto) { setCharger(false); setPret(false); return undefined }
    const evts = ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart']
    let idle
    const activer = () => { nettoyer(); setCharger(true) }
    const minuterie = setTimeout(() => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(activer, { timeout: 1500 }) : setTimeout(activer, 0)
    }, delai)
    function nettoyer() {
      clearTimeout(minuterie)
      if (idle && window.cancelIdleCallback) window.cancelIdleCallback(idle)
      evts.forEach((e) => window.removeEventListener(e, activer))
    }
    evts.forEach((e) => window.addEventListener(e, activer, { once: true, passive: true }))
    return nettoyer
  }, [auto, delai])

  useEffect(() => {
    if (prefs.easy) { setCharger(false); setPret(false) }
  }, [prefs.easy])

  // Pas de rendu hors écran ni onglet caché.
  useEffect(() => {
    const el = ref.current
    if (!el || !window.IntersectionObserver) return undefined
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '80px' })
    io.observe(el)
    const vis = () => setOngletVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', vis)
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', vis) }
  }, [])

  const zone = ZONES.find((z) => z.id === selection)
  const montre3D = charger && !echec
  return (
    <div className={`heart-stage ${className}`} ref={ref}>
      <div className="halo" aria-hidden="true" />
      <svg className="bg-ecg" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
        <path d={ECG_FOND} transform="translate(0 10)" />
        <path d={ECG_FOND} transform="translate(0 40)" />
      </svg>
      <img className="poster fallback" src={POSTER} data-hidden={montre3D && pret} width="900" height="900" decoding="async"
        alt="Illustration : cœur anatomique bleu en trois dimensions, posé sur un socle lumineux" />
      {montre3D && (
        <div className="stage-3d" style={{ position: 'absolute', inset: 0, opacity: pret ? 1 : 0, transition: 'opacity 600ms ease' }}>
          <Repli onErreur={() => setEchec(true)}>
            <Suspense fallback={null}>
              <Heart3D selection={selection} onChoisir={setSelection} actif={visible && ongletVisible}
                mouvement={!mouvementReduit()} leger={appareilModeste()} zoom={zoom} bpm={bpm ?? 60} onPret={() => setPret(true)} />
            </Suspense>
          </Repli>
        </div>
      )}
      {montre3D && !pret && <div className="heart-load" role="status"><span aria-hidden="true" /><span className="sr-only">Chargement du cœur en 3D…</span></div>}
      {!charger && possible && !auto && (
        <button type="button" className="btn btn-secondary btn-3d hide-easy" onClick={() => setCharger(true)}>
          <Icon name="cube" /> Voir le cœur en 3D
        </button>
      )}
      {montre3D && pret && (
        <div className="heart-meta row">
          <span className="badge badge-info" title="Rythme de l’animation">
            <Icon name="heart" size={14} /> {bpm ? `${Math.round(bpm)} bpm · dernier ECG` : '60 bpm · rythme illustratif'}
          </span>
          <div className="row" style={{ gap: 4 }}>
            <button type="button" className="zone-chip" onClick={() => setZoom((z) => Math.min(1.35, z + 0.15))} aria-label="Rapprocher le cœur" disabled={zoom >= 1.35}>+</button>
            <button type="button" className="zone-chip" onClick={() => setZoom((z) => Math.max(0.85, z - 0.15))} aria-label="Éloigner le cœur" disabled={zoom <= 0.85}>−</button>
          </div>
        </div>
      )}
      {zone && (
        <section className="card zone-card" aria-live="polite" aria-label={`Explication : ${zone.nom}`}>
          <span className="eyebrow">{zone.court}</span>
          <h3>{zone.nom}</h3>
          <p>{zone.texte}</p>
          <p><strong>Sur l’ECG :</strong> {zone.ecg}</p>
          <button type="button" className="link-arrow" style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer', font: 'inherit' }} onClick={() => setSelection(null)}>
            <Icon name="arrowLeft" size={18} /> Vue d’ensemble
          </button>
        </section>
      )}
      {legende && (
        <div className="heart-legend" role="group" aria-label="Explorer les parties du cœur">
          {ZONES.map((z) => (
            <button key={z.id} type="button" className="zone-chip" aria-pressed={selection === z.id} onClick={() => setSelection(selection === z.id ? null : z.id)}>{z.nom}</button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Visuel de l'accueil public : même cœur, sur fond bleu nuit, avec le tracé ECG lumineux. */
export default function HeroHeart() {
  const { prefs } = usePrefs()
  return (
    <div className="hero-visual" style={{ '--beat': '1s' }}>
      <HeartStage delai={5000} />
      <EcgLine anime={!prefs.easy} />
    </div>
  )
}
