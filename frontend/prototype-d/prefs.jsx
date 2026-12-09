// Préférences d'affichage (thème, taille du texte, Lecture facile, mouvement), appliquées à <html>.
import { createContext, useContext, useEffect, useState } from 'react'

const CLE = 'coria-d.prefs'
const DEFAUT = { theme: 'clair', texte: 'normal', facile: false, mouvement: true }
const Ctx = createContext({ prefs: DEFAUT, maj: () => {} })
export const usePrefs = () => useContext(Ctx)

export function PrefsProvider({ children }) {
  const [prefs, setPrefs] = useState(() => {
    try { return { ...DEFAUT, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') } } catch { return DEFAUT }
  })
  useEffect(() => {
    const h = document.documentElement
    h.dataset.theme = prefs.theme === 'dark' ? 'dark' : 'light'
    h.dataset.text = prefs.texte
    h.dataset.easy = String(prefs.facile)
    h.dataset.motion = prefs.mouvement ? 'normal' : 'reduit'
    localStorage.setItem(CLE, JSON.stringify(prefs))
  }, [prefs])
  const maj = (p) => setPrefs((x) => ({ ...x, ...p }))
  return <Ctx.Provider value={{ prefs, maj }}>{children}</Ctx.Provider>
}

/** États de démonstration (panneau « Maquette ») : normal, chargement, vide, erreur. */
const DemoCtx = createContext({ etat: 'normal', setEtat: () => {} })
export const useDemo = () => useContext(DemoCtx)
export function DemoProvider({ children }) {
  const [etat, setEtat] = useState(() => new URLSearchParams(window.location.search).get('etat') ?? 'normal')
  return <DemoCtx.Provider value={{ etat, setEtat }}>{children}</DemoCtx.Provider>
}
