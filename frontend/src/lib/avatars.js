// Les six visages de l'assistante virtuelle CorIA (images fournies par l'équipe, non modifiées : seulement
// redimensionnées en WebP). Ce sont des avatars d'une IA : aucun médecin ne répond derrière ces visages.
export const AVATARS = [
  { id: 1, src: '/images/avatars/coria-1.webp', mini: '/images/avatars/coria-1-mini.webp', description: 'foulard bleu clair, blouse blanche et stéthoscope' },
  { id: 2, src: '/images/avatars/coria-2.webp', mini: '/images/avatars/coria-2-mini.webp', description: 'lunettes rondes et frange, blouse blanche' },
  { id: 3, src: '/images/avatars/coria-3.webp', mini: '/images/avatars/coria-3-mini.webp', description: 'lunettes fines et cheveux longs, blouse blanche' },
  { id: 4, src: '/images/avatars/coria-4.webp', mini: '/images/avatars/coria-4-mini.webp', description: 'cheveux bruns bouclés, grand sourire, blouse blanche' },
  { id: 5, src: '/images/avatars/coria-5.webp', mini: '/images/avatars/coria-5-mini.webp', description: 'barbe courte, blouse blanche et stéthoscope' },
  { id: 6, src: '/images/avatars/coria-6.webp', mini: '/images/avatars/coria-6-mini.webp', description: 'cheveux longs et lisses, sourire, blouse blanche' },
]

/** Avatar principal par défaut : cheveux bruns, le plus proche de la cardiologue des maquettes. */
export const AVATAR_DEFAUT = 4

export const avatarParId = (id) => AVATARS.find((a) => a.id === Number(id)) ?? AVATARS.find((a) => a.id === AVATAR_DEFAUT)

/** Les autres visages, dans l'ordre, pour les mosaïques (landing, suivi). */
export const autresAvatars = (id) => AVATARS.filter((a) => a.id !== avatarParId(id).id)
