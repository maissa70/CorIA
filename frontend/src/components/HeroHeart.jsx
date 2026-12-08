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
  const faible = (navigator.hardwareConcurrency ?? 4) < 4 || (navigator.deviceMemory ?? 4) < 2 || navigator.connection?.saveData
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
    // différé après le premier affichage : la 3D ne retarde pas le contenu principal
    const id = (window.requestIdleCallback ?? ((f) => setTimeout(f, 300)))(() => setActif(peutAfficher3D(prefs)))
    return () => (window.cancelIdleCallback ?? clearTimeout)(id)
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
