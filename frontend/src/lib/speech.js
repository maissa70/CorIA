// Saisie vocale (Web Speech API, fr-FR) et lecture à voix haute. Masquées proprement si non gérées.

export function reconnaissanceDisponible() {
  return typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition)
}

export function syntheseDisponible() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function'
}

/** Démarre une écoute ; renvoie une fonction d'arrêt. */
export function ecouter({ onTexte, onFin, onErreur }) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition
  const rec = new R()
  rec.lang = 'fr-FR'
  rec.interimResults = true
  rec.continuous = false
  rec.onresult = (e) => onTexte(Array.from(e.results).map((r) => r[0].transcript).join(' '))
  rec.onerror = (e) => onErreur?.(e.error === 'not-allowed'
    ? 'Le micro est bloqué. Autorisez-le dans les réglages du navigateur, ou écrivez votre message.'
    : 'Je n’ai pas bien entendu. Réessayez ou écrivez votre message.')
  rec.onend = () => onFin?.()
  rec.start()
  return () => rec.stop()
}

export function lire(texte) {
  if (!syntheseDisponible()) return
  window.speechSynthesis.cancel()
  const u = new window.SpeechSynthesisUtterance(texte)
  u.lang = 'fr-FR'
  u.rate = 0.95
  window.speechSynthesis.speak(u)
}

export function arreterLecture() {
  if (syntheseDisponible()) window.speechSynthesis.cancel()
}
