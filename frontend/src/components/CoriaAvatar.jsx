import { usePrefs } from '../context/PrefsContext.jsx'
import { avatarParId } from '../lib/avatars.js'

/**
 * Avatar de l'assistante virtuelle CorIA (visage choisi dans Paramètres, le même partout).
 * etat : 'repos' (respiration, léger balancement) · 'ecoute' (halo attentif) · 'ecrit' (prépare sa réponse).
 * portrait : grand format (image entière) au lieu du médaillon rond.
 * Décoratif par défaut (alt vide) : le nom « CorIA » est toujours écrit à côté.
 */
export default function CoriaAvatar({ taille = 48, etat = 'repos', portrait = false, alt = '', className = '', id }) {
  const { prefs } = usePrefs()
  const a = avatarParId(id ?? prefs.avatar)
  if (portrait) {
    return (
      <figure className={`coria-portrait ${className}`} data-etat={etat}>
        <span className="coria-halo" aria-hidden="true" />
        <img src={a.src} alt={alt} width="720" height="780" decoding="async" />
        {etat === 'ecrit' && <span className="coria-typing" aria-hidden="true"><i /><i /><i /></span>}
      </figure>
    )
  }
  return (
    <span className={`coria-av ${className}`} data-etat={etat} style={{ '--s': `${taille}px` }}>
      <img src={a.mini} alt={alt} width={taille} height={taille} decoding="async" loading="lazy" />
      {etat === 'ecrit' && <span className="coria-typing mini" aria-hidden="true"><i /><i /><i /></span>}
    </span>
  )
}
