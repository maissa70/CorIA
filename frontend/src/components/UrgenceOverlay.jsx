import { useEffect, useRef } from 'react'
import Icon from './Icon.jsx'

/** Alerte urgence en plein écran : grand bouton « Appeler le 190 » et consignes simples. */
export default function UrgenceOverlay({ message, onFermer }) {
  const ref = useRef(null)
  useEffect(() => {
    ref.current?.focus()
    const echap = (e) => e.key === 'Escape' && onFermer()
    window.addEventListener('keydown', echap)
    return () => window.removeEventListener('keydown', echap)
  }, [onFermer])
  return (
    <div className="urgence-overlay" role="alertdialog" aria-modal="true" aria-labelledby="urg-titre" aria-describedby="urg-msg" data-testid="urgence">
      <div className="inner stack">
        <Icon name="alert" size={64} style={{ margin: '0 auto' }} />
        <h2 id="urg-titre" style={{ fontSize: 'var(--fs-2xl)' }}>Appelez le 190 maintenant</h2>
        <p id="urg-msg" style={{ fontSize: 'var(--fs-lg)' }}>{message}</p>
        <a ref={ref} className="btn btn-call" href="tel:190"><Icon name="phone" size={36} /> Appeler le 190</a>
        <ul>
          <li>Arrêtez toute activité, asseyez-vous ou allongez-vous.</li>
          <li>Ne restez pas seul(e) : prévenez quelqu'un près de vous.</li>
          <li>Ne prenez pas la route vous-même.</li>
          <li>Gardez votre téléphone près de vous et la porte accessible.</li>
        </ul>
        <button type="button" className="btn btn-ghost" style={{ color: '#fff', borderColor: '#fff' }} onClick={onFermer}>
          J'ai compris, revenir à la conversation
        </button>
      </div>
    </div>
  )
}
