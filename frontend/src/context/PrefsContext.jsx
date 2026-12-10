import { createContext, useContext, useEffect, useMemo, useState } from 'react'

// Préférences d'affichage mémorisées sur l'appareil (aucune donnée de santé).
const PrefsContext = createContext(null)
const CLE = 'coria.prefs'
/** Appareil peu puissant : les scènes 3D du cœur sont coupées d'office (modifiable dans Paramètres). */
export function appareilLent() {
  if (typeof navigator === 'undefined') return false
  return (navigator.hardwareConcurrency ?? 8) <= 2 || (navigator.deviceMemory ?? 8) <= 2
}
const DEFAUT = { easy: false, theme: 'light', text: 'normal', voix: false, mini: false, avatar: 4, vues3d: !appareilLent() }

function lire() {
  try {
    return { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') }
  } catch {
    return DEFAUT
  }
}

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(lire)
  useEffect(() => {
    const el = document.documentElement
    el.dataset.easy = String(prefs.easy)
    el.dataset.theme = prefs.theme
    el.dataset.text = prefs.text
    el.dataset.vues3d = String(prefs.vues3d !== false)
    localStorage.setItem(CLE, JSON.stringify(prefs))
  }, [prefs])
  const value = useMemo(() => ({
    prefs,
    set: (k, v) => {
      // changement de thème : transition douce des couleurs, sauf mouvement réduit
      if (k === 'theme' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        const el = document.documentElement
        el.classList.add('theme-anim')
        setTimeout(() => el.classList.remove('theme-anim'), 600)
      }
      setPrefs((p) => ({ ...p, [k]: v }))
    },
    toggle: (k) => setPrefs((p) => ({ ...p, [k]: !p[k] })),
  }), [prefs])
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

export const usePrefs = () => useContext(PrefsContext)

/** Vrai si la requête média correspond (mise à jour en direct). */
export function useMedia(requete) {
  const lireMq = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(requete).matches : true)
  const [ok, setOk] = useState(lireMq)
  useEffect(() => {
    if (!window.matchMedia) return undefined
    const mq = window.matchMedia(requete)
    const maj = () => setOk(mq.matches)
    maj()
    mq.addEventListener?.('change', maj)
    return () => mq.removeEventListener?.('change', maj)
  }, [requete])
  return ok
}
