import { Component, lazy, Suspense, useEffect, useState } from 'react'
import { usePrefs } from '../context/PrefsContext.jsx'
import EcgLine from './EcgLine.jsx'

const Heart3D = lazy(() => import('./Heart3D.jsx'))

export function webglDisponible() {
  try {
    const c = document.createElement('canvas')
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')))
  } catch {
    return false
  }
}

/** La 3D n'est affichée que si WebGL est disponible, sans « réduire les animations », hors Lecture facile
 *  et sur un appareil assez puissant. Sinon : image statique de repli. */
export function peutAfficher3D({ easy }) {
  if (typeof window === 'undefined' || easy) return false
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false
  // mobiles et tablettes (écran étroit ou pointeur tactile) : image statique, plus légère pour la batterie
  const mobile = window.innerWidth < 900 || window.matchMedia?.('(pointer: coarse)').matches
  const faible = mobile || (navigator.hardwareConcurrency ?? 4) < 4 || (navigator.deviceMemory ?? 4) < 2 || navigator.connection?.saveData
  if (faible) return false
  return webglDisponible()
}

class Repli extends Component {
  state = { erreur: false }
  static getDerivedStateFromError() { return { erreur: true } }
  render() { return this.state.erreur ? this.props.fallback : this.props.children }
}

export default function HeroHeart() {
  const { prefs } = usePrefs()
  const [actif, setActif] = useState(false)
  useEffect(() => {
    // Différé : la 3D (three.js) n'est chargée qu'au premier geste de l'utilisateur ou après 5 s,
    // pour ne pas retarder l'affichage ni bloquer le fil principal au chargement.
    if (!peutAfficher3D(prefs)) { setActif(false); return undefined }
    const evts = ['pointermove', 'pointerdown', 'scroll', 'keydown', 'touchstart']
    const activer = () => { nettoyer(); setActif(true) }
    const minuterie = setTimeout(activer, 5000)
    function nettoyer() {
      clearTimeout(minuterie)
      evts.forEach((e) => window.removeEventListener(e, activer))
    }
    evts.forEach((e) => window.addEventListener(e, activer, { once: true, passive: true }))
    return nettoyer
  }, [prefs])
  const image = (
    <img className="fallback" src="/images/image.webp" alt="Illustration d'un cœur entouré d'un tracé ECG bleu et rouge" width="960" height="540" decoding="async" fetchPriority="high" />
  )
  return (
    <div className="hero-visual ecg-paper" style={{ '--beat': '1s' }}>
      {actif ? (
        <Repli fallback={image}>
          <Suspense fallback={image}><Heart3D periode={1} /></Suspense>
        </Repli>
      ) : image}
      <EcgLine anime={!prefs.easy} />
    </div>
  )
}
