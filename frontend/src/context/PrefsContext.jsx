import { createContext, useContext, useEffect, useMemo, useState } from 'react'

// Préférences d'affichage mémorisées sur l'appareil (aucune donnée de santé).
const PrefsContext = createContext(null)
const CLE = 'coria.prefs'
const DEFAUT = { easy: false, theme: 'light', text: 'normal', voix: false }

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
    localStorage.setItem(CLE, JSON.stringify(prefs))
  }, [prefs])
  const value = useMemo(() => ({
    prefs,
    set: (k, v) => setPrefs((p) => ({ ...p, [k]: v })),
    toggle: (k) => setPrefs((p) => ({ ...p, [k]: !p[k] })),
  }), [prefs])
  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>
}

export const usePrefs = () => useContext(PrefsContext)
