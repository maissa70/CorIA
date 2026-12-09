import { useSyncExternalStore } from 'react'

// Photo de profil du patient : réduite à 192 px et gardée sur CET appareil uniquement (localStorage),
// une clé par compte pour ne jamais mélanger deux patients sur un même ordinateur. Rien n'est envoyé au serveur.
const cle = (user) => `coria.photo.${user?.id ?? 'anon'}`
const abonnes = new Set()
const prevenir = () => abonnes.forEach((f) => f())

export function lirePhoto(user) {
  try { return user ? localStorage.getItem(cle(user)) : null } catch { return null }
}

export function usePhotoProfil(user) {
  return useSyncExternalStore((f) => { abonnes.add(f); return () => abonnes.delete(f) }, () => lirePhoto(user), () => null)
}

/** Réduit l'image choisie (carré centré, 192 px, JPEG) puis l'enregistre. Rejette si le fichier n'est pas une image. */
export function enregistrerPhoto(user, fichier) {
  return new Promise((resolve, reject) => {
    if (!fichier || !/^image\/(png|jpe?g|webp)$/.test(fichier.type)) { reject(new Error('Choisissez une image PNG, JPEG ou WebP.')); return }
    if (fichier.size > 8 * 1024 * 1024) { reject(new Error('Image trop lourde (8 Mo maximum).')); return }
    const url = URL.createObjectURL(fichier)
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = 192
      const cote = Math.min(img.width, img.height)
      c.getContext('2d').drawImage(img, (img.width - cote) / 2, (img.height - cote) / 2, cote, cote, 0, 0, 192, 192)
      URL.revokeObjectURL(url)
      try { localStorage.setItem(cle(user), c.toDataURL('image/jpeg', 0.85)); prevenir(); resolve() } catch { reject(new Error('Impossible d’enregistrer la photo sur cet appareil.')) }
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible.')) }
    img.src = url
  })
}

export function supprimerPhoto(user) {
  try { localStorage.removeItem(cle(user)) } catch { /* rien */ }
  prevenir()
}

export const initiales = (user) => (user?.display_name || user?.email || '?').trim().slice(0, 1).toUpperCase()

/** Avatar du patient (distinct de CorIA) : sa photo si elle existe, sinon un médaillon dégradé avec l'initiale. */
export default function ProfilAvatar({ user, taille = 40, className = '' }) {
  const photo = usePhotoProfil(user)
  return (
    <span className={`avatar-sm ${className}`} aria-hidden="true" style={{ width: taille, height: taille, fontSize: taille * 0.42 }}>
      {photo ? <img src={photo} alt="" width={taille} height={taille} /> : initiales(user)}
    </span>
  )
}
