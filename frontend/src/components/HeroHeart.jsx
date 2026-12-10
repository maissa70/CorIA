import { useEffect, useRef, useState } from 'react'
import { usePrefs } from '../context/PrefsContext.jsx'
import { ZONES } from '../lib/coeur.js'
import Icon from './Icon.jsx'

// Le cœur est l'illustration fournie pour l'accueil, utilisée telle quelle (anneaux, tracés ECG et socle compris).
// Autour d'elle : profondeur à la souris, pulsation au rythme réel, anneaux et particules animés.
export const IMAGE_COEUR = '/images/coeur-accueil.webp'

export function webglDisponible() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

const mouvementReduit = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Effets 3D/WebGL facultatifs (ruban 3D du résultat) : jamais en Lecture facile ni avec « réduire les animations ». */
export function peutAfficher3D({ easy }) {
  if (typeof window === 'undefined' || easy || mouvementReduit()) return false
  return webglDisponible()
}

/** Particules cyan qui montent doucement autour du cœur (canvas 2D léger, en pause hors écran). */
function Particules({ actif }) {
  const ref = useRef(null)
  useEffect(() => {
    const c = ref.current
    if (!c || !actif) return undefined
    const ctx = c.getContext('2d')
    if (!ctx) return undefined
    let id, l = 0, h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const taille = () => { l = c.clientWidth; h = c.clientHeight; c.width = l * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    taille()
    const pts = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() * 1.8, v: 0.00025 + Math.random() * 0.0007, p: Math.random() * 6.28 }))
    const dessiner = (t) => {
      ctx.clearRect(0, 0, l, h)
      for (const p of pts) {
        p.y -= p.v; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random() }
        const a = 0.35 + 0.45 * Math.sin(t / 700 + p.p)
        ctx.beginPath()
        ctx.fillStyle = `rgba(103, 221, 245, ${a.toFixed(3)})`
        ctx.shadowColor = 'rgba(103, 221, 245, 0.9)'; ctx.shadowBlur = 6
        ctx.arc(p.x * l, p.y * h, p.r, 0, 6.283)
        ctx.fill()
      }
      id = requestAnimationFrame(dessiner)
    }
    id = requestAnimationFrame(dessiner)
    const ro = window.ResizeObserver ? new ResizeObserver(taille) : null
    ro?.observe(c)
    return () => { cancelAnimationFrame(id); ro?.disconnect() }
  }, [actif])
  return <canvas ref={ref} className="holo-particles" aria-hidden="true" />
}

const ECG_FOND = 'M0 60 h60 l8 -10 l8 10 h14 l6 10 l9 -52 l9 62 l6 -20 h18 q10 -18 20 0 h40 l8 -10 l8 10 h14 l6 10 l9 -52 l9 62 l6 -20 h18 q10 -18 20 0 h40 l8 -10 l8 10 h14 l6 10 l9 -52 l9 62 l6 -20 h18 q10 -18 20 0 h60'

/**
 * Scène du cœur de référence. Zones explorables à la souris, au doigt et au clavier (boutons HTML).
 * bpm : fréquence du dernier ECG analysé ; sans mesure, rythme illustratif de 60 bpm (et c'est écrit).
 */
export function HeartStage({ bpm = null, legende = true, controles = true, className = '' }) {
  const { prefs } = usePrefs()
  const anime = !prefs.easy && !mouvementReduit()
  const [selection, setSelection] = useState(null)
  const [zoom, setZoom] = useState(1)
  const [auto, setAuto] = useState(true)
  const [visible, setVisible] = useState(true)
  const [charge, setCharge] = useState(false)
  const ref = useRef(null)
  const cadre = useRef(0)

  useEffect(() => {
    const el = ref.current
    if (!el || !window.IntersectionObserver) return undefined
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && document.visibilityState !== 'hidden'), { rootMargin: '60px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Profondeur : l'image s'incline vers la souris, le halo et les anneaux bougent à l'opposé.
  const bouger = (e) => {
    if (!anime || e.pointerType === 'touch') return
    const r = ref.current.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5
    cancelAnimationFrame(cadre.current)
    cadre.current = requestAnimationFrame(() => {
      ref.current?.style.setProperty('--px', x.toFixed(3))
      ref.current?.style.setProperty('--py', y.toFixed(3))
    })
  }
  const quitter = () => { ref.current?.style.setProperty('--px', 0); ref.current?.style.setProperty('--py', 0) }
  const reinitialiser = () => { setZoom(1); setSelection(null); setAuto(true); quitter() }

  const zone = ZONES.find((z) => z.id === selection)
  const periode = 60 / Math.min(180, Math.max(40, bpm ?? 60))
  return (
    <div className={`heart-stage holo ${className}`} ref={ref} onPointerMove={bouger} onPointerLeave={quitter}
      data-anime={anime} data-auto={auto} data-charge={charge} data-zone={selection ?? ''}
      style={{ '--beat': `${periode.toFixed(3)}s`, '--zoom': zoom }}>
      <div className="holo-glow" aria-hidden="true" />
      <svg className="bg-ecg" viewBox="0 0 600 120" preserveAspectRatio="none" aria-hidden="true">
        <path d={ECG_FOND} transform="translate(0 10)" />
        <path d={ECG_FOND} transform="translate(0 40)" />
      </svg>
      {anime && visible && <Particules actif />}
      <div className="holo-scene">
        <svg className="holo-rings back" viewBox="0 0 400 400" aria-hidden="true">
          <ellipse cx="200" cy="205" rx="185" ry="52" /><ellipse cx="200" cy="300" rx="150" ry="34" />
        </svg>
        <div className="holo-heart">
          <img className="holo-img" src={IMAGE_COEUR} width="414" height="434" decoding="async" onLoad={() => setCharge(true)}
            alt="Cœur anatomique rouge et bleu, entouré d’anneaux holographiques cyan, posé sur un socle lumineux" />
          <span className="holo-pedestal" aria-hidden="true" />
          {ZONES.map((z) => (
            <button key={z.id} type="button" className="holo-spot" style={{ left: `${z.x}%`, top: `${z.y}%` }}
              aria-pressed={selection === z.id} aria-label={`${z.nom} : en savoir plus`} title={z.nom}
              onClick={() => setSelection(selection === z.id ? null : z.id)}>
              <span aria-hidden="true" />
            </button>
          ))}
        </div>
        <svg className="holo-rings front" viewBox="0 0 400 400" aria-hidden="true">
          <path d="M15 205 A185 52 0 0 0 385 205" /><path d="M50 300 A150 34 0 0 0 350 300" />
        </svg>
      </div>

      <div className="heart-meta row">
        <span className="badge badge-info" title="Rythme de l’animation">
          <Icon name="heart" size={14} /> {bpm ? `${Math.round(bpm)} bpm · dernier ECG` : '60 bpm · rythme illustratif'}
        </span>
      </div>
      {controles && (
        <div className="holo-controls" role="group" aria-label="Contrôles du cœur">
          {anime && (
            <button type="button" className="zone-chip" aria-pressed={auto} onClick={() => setAuto(!auto)} title="Rotation automatique">
              <Icon name={auto ? 'pause' : 'play'} size={16} /><span className="sr-only">Rotation automatique</span>
            </button>
          )}
          <button type="button" className="zone-chip" onClick={() => setZoom((z) => Math.min(1.3, +(z + 0.1).toFixed(2)))} aria-label="Agrandir le cœur" disabled={zoom >= 1.3}><Icon name="zoomIn" size={16} /></button>
          <button type="button" className="zone-chip" onClick={() => setZoom((z) => Math.max(0.8, +(z - 0.1).toFixed(2)))} aria-label="Réduire le cœur" disabled={zoom <= 0.8}><Icon name="zoomOut" size={16} /></button>
          <button type="button" className="zone-chip" onClick={reinitialiser} aria-label="Réinitialiser la vue"><Icon name="history" size={16} /></button>
        </div>
      )}
      {zone && (
        <section className="card zone-card" aria-live="polite" aria-label={`Explication : ${zone.nom}`}>
          <span className="eyebrow">{zone.court}</span>
          <h3>{zone.nom}</h3>
          <p>{zone.texte}</p>
          <p><strong>Sur l’ECG :</strong> {zone.ecg}</p>
          <button type="button" className="link-arrow" onClick={() => setSelection(null)}>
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

export const IMAGE_COEUR_HOLO = '/images/coeur-holo.webp'
const TRACE_FOND = 'M0 52 L120 52 L132 44 L142 52 L170 52 L178 60 L190 10 L202 80 L212 52 L250 52 L262 42 L276 52 L380 52 L392 44 L402 52 L430 52 L438 60 L450 10 L462 80 L472 52 L510 52 L522 42 L536 52 L600 52'

/** 14 particules qui montent du socle (positions fixes, comme la maquette). */
const PARTICULES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(50 + Math.sin(i * 2.4) * 30).toFixed(1)}%`,
  animationDuration: `${(6 + (i % 5) * 1.3).toFixed(1)}s`,
  animationDelay: `-${((i * 0.61) % 7).toFixed(2)}s`,
  '--dx': `${Math.round(Math.cos(i * 1.7) * 34)}px`,
}))

/**
 * Visuel du site public : cœur holographique dans une scène CSS 3D (calques en translateZ).
 * La scène s'incline vers la souris (±9° / ±12°) : le style est posé directement sur le calque,
 * sans re-rendu React. Pas d'inclinaison sur écran tactile, en mouvement réduit ni en Lecture facile.
 */
export default function HeroHeart() {
  const { prefs } = usePrefs()
  const carte = useRef(null)
  const cadre = useRef(0)
  const inclinable = () => !prefs.easy && !mouvementReduit() && !window.matchMedia?.('(hover: none)').matches

  const bouger = (e) => {
    if (e.pointerType === 'touch' || !inclinable()) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2))
    const y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2))
    cancelAnimationFrame(cadre.current)
    cadre.current = requestAnimationFrame(() => {
      if (carte.current) carte.current.style.transform = `rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg)`
    })
  }
  const aPlat = () => {
    cancelAnimationFrame(cadre.current)
    if (carte.current) carte.current.style.transform = ''
  }
  useEffect(() => () => cancelAnimationFrame(cadre.current), [])
  useEffect(() => { if (prefs.easy) aPlat() }, [prefs.easy])

  return (
    <div className="hero-visual lh" onPointerMove={bouger} onPointerLeave={aPlat}>
      <div className="lh-card" ref={carte}>
        <div className="lh-l lh-aura" aria-hidden="true" />
        <svg className="lh-l lh-ecg ecg-line" viewBox="0 0 600 90" preserveAspectRatio="none" aria-hidden="true"><path d={TRACE_FOND} /></svg>
        <div className="lh-l lh-grid" aria-hidden="true" />
        <div className="lh-l lh-orbit b" aria-hidden="true"><div className="lh-ring" /></div>
        <div className="lh-l lh-beam" aria-hidden="true" />
        <div className="lh-l lh-base" aria-hidden="true">
          <div className="lh-disc" /><span className="lh-rip" /><span className="lh-rip r2" /><span className="lh-rip r3" />
        </div>
        <div className="lh-l lh-shadow" aria-hidden="true" />
        {PARTICULES.map((style, i) => <span key={i} className="lh-pt" aria-hidden="true" style={style} />)}
        <div className="lh-l lh-heart">
          <div className="lh-float">
            <div className="lh-beat">
              <div className="lh-spin" aria-hidden="true" />
              <img src={IMAGE_COEUR_HOLO} alt="Cœur anatomique holographique en 3D, rouge et bleu, entouré d’anneaux lumineux" width="1024" height="1024" decoding="async" fetchPriority="high" />
              <span className="lh-glow" aria-hidden="true" />
            </div>
          </div>
        </div>
        <div className="lh-l lh-orbit f" aria-hidden="true"><div className="lh-ring" /></div>
        <span className="lh-chip a"><strong>72 bpm</strong>exemple de mesure</span>
        <span className="lh-chip b">12 dérivations analysées</span>
        <span className="lh-chip c"><span className="point" aria-hidden="true">●</span> Zones expliquées</span>
      </div>
      <span className="lh-hint" aria-hidden="true">Déplacez la souris pour faire pivoter le cœur</span>
    </div>
  )
}
