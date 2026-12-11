import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { PrefsProvider } from './context/PrefsContext.jsx'
import { setLangue } from './lib/i18n.js'
import './styles/tokens.css'
import './styles/base.css'
import './styles/components.css'
import './styles/app.css'
import './styles/commun.css'
import './styles/scene-accueil.css'
import './styles/auth.css'
import './styles/scene-coeur.css'
import './styles/tableau.css'
import './styles/resultat.css'
import './styles/pages.css'

setLangue('fr')

// Application installable (PWA) : le service worker n'est actif qu'en version compilée,
// pour ne pas gêner le rechargement à chaud en développement.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <PrefsProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </PrefsProvider>
    </BrowserRouter>
  </StrictMode>,
)
