import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { api } from '../lib/api.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [pret, setPret] = useState(false)

  const rafraichir = useCallback(async () => {
    try {
      setUser(await api('/auth/me'))
    } catch {
      setUser(null)
    } finally {
      setPret(true)
    }
  }, [])

  useEffect(() => {
    rafraichir()
    const surExpiration = () => setUser(null)
    window.addEventListener('coria:unauthorized', surExpiration)
    return () => window.removeEventListener('coria:unauthorized', surExpiration)
  }, [rafraichir])

  const value = useMemo(() => ({
    user, pret, rafraichir,
    demande: user?.demande_ecg ?? null,
    setDemande: (d) => setUser((u) => (u ? { ...u, demande_ecg: d } : u)),
    connexion: async (email, password) => {
      const u = await api('/auth/login', { method: 'POST', json: { email, password } })
      // rappel de la demande d'ECG en attente à chaque connexion
      Object.keys(sessionStorage).filter((k) => k.startsWith('coria.rappel.')).forEach((k) => sessionStorage.removeItem(k))
      setUser(u)
      return u
    },
    inscription: async (data) => {
      const u = await api('/auth/register', { method: 'POST', json: data })
      setUser(u)
      return u
    },
    deconnexion: async () => {
      try { await api('/auth/logout', { method: 'POST' }) } finally { setUser(null) }
    },
  }), [user, pret, rafraichir])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)
