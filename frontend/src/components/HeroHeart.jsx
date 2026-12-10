import { useEffect, useRef } from 'react'
import { usePrefs } from '../context/PrefsContext.jsx'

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
  const inclinable = () => !prefs.easy && prefs.vues3d !== false && !mouvementReduit() && !window.matchMedia?.('(hover: none)').matches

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
  useEffect(() => { if (prefs.easy || prefs.vues3d === false) aPlat() }, [prefs.easy, prefs.vues3d])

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
