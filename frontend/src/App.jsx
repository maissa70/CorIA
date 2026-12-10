import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { useAuth } from './context/AuthContext.jsx'
import { Login, Register } from './pages/Auth.jsx'
import Landing from './pages/Landing.jsx'

// L'espace patient est chargé à la demande : la page d'accueil reste légère.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Assistant = lazy(() => import('./pages/Assistant.jsx'))
const EcgImport = lazy(() => import('./pages/EcgImport.jsx'))
const EcgResult = lazy(() => import('./pages/EcgResult.jsx'))
const EcgHub = lazy(() => import('./pages/EcgHub.jsx'))
const Suivi = lazy(() => import('./pages/Suivi.jsx'))
const Rapports = lazy(() => import('./pages/Rapports.jsx'))
const Compare = lazy(() => import('./pages/Compare.jsx'))
const Journal = lazy(() => import('./pages/Journal.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const Emergency = lazy(() => import('./pages/Emergency.jsx'))

function Chargement() {
  return (
    <div className="stack" role="status" aria-live="polite" style={{ padding: 8 }}>
      <span className="sr-only">Chargement…</span>
      <div className="skeleton" style={{ height: 44, width: '40%' }} />
      <div className="skeleton" style={{ height: 180 }} />
      <div className="skeleton" style={{ height: 120 }} />
    </div>
  )
}

const TITRES = [
  ['/espace/assistant', 'Assistant IA'], ['/espace/ecg/import', 'Importer un ECG'], ['/espace/ecg/comparer', 'Comparer deux ECG'],
  ['/espace/ecg/', 'Résultat ECG'], ['/espace/ecg', 'Analyse ECG'], ['/espace/suivi', 'Mon suivi'],
  ['/espace/rapports', 'Rapports'], ['/espace/journal', 'Journal des symptômes'], ['/espace/profil', 'Paramètres'],
  ['/espace/urgence', "Fiche d'urgence"], ['/espace', 'Accueil'], ['/connexion', 'Connexion'], ['/inscription', 'Inscription'],
]

function Protege({ children }) {
  const { user, pret } = useAuth()
  const loc = useLocation()
  if (!pret) return <Chargement />
  if (!user) return <Navigate to="/connexion" replace state={{ from: loc.pathname }} />
  return <Suspense fallback={<Chargement />}>{children}</Suspense>
}

function TitreEtFocus() {
  const loc = useLocation()
  useEffect(() => {
    // annonce le changement de page aux lecteurs d'écran et ramène le focus en haut du contenu
    const main = document.getElementById('contenu')
    if (main && loc.hash === '') main.focus({ preventScroll: false })
    if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
    const t = TITRES.find(([p]) => loc.pathname.startsWith(p))
    document.title = t ? `${t[1]} · CorIA` : 'CorIA — votre cœur, expliqué simplement'
  }, [loc.pathname, loc.hash])
  return null
}

function Introuvable() {
  const { user } = useAuth()
  return (
    <div className="container page">
      <div className="card empty" style={{ maxWidth: 560, margin: '40px auto' }}>
        <p className="num" style={{ fontSize: 56, fontWeight: 800, margin: 0, color: 'var(--primary)' }}>404</p>
        <h1>Page introuvable</h1>
        <p className="muted">Cette adresse n'existe pas ou n'est plus disponible.</p>
        <p><Link className="btn btn-primary" to={user ? '/espace' : '/'}>Revenir à l'accueil</Link></p>
      </div>
    </div>
  )
}

export default function App() {
  const { user, pret } = useAuth()
  return (
    <>
      <TitreEtFocus />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/connexion" element={pret && user ? <Navigate to="/espace" replace /> : <Login />} />
          <Route path="/inscription" element={pret && user ? <Navigate to="/espace" replace /> : <Register />} />
          <Route path="/espace" element={<Protege><Dashboard /></Protege>} />
          <Route path="/espace/assistant" element={<Protege><Assistant /></Protege>} />
          <Route path="/espace/assistant/:id" element={<Protege><Assistant /></Protege>} />
          <Route path="/espace/ecg" element={<Protege><EcgHub /></Protege>} />
          <Route path="/espace/ecg/import" element={<Protege><EcgImport /></Protege>} />
          <Route path="/espace/ecg/comparer" element={<Protege><Compare /></Protege>} />
          <Route path="/espace/ecg/:id" element={<Protege><EcgResult /></Protege>} />
          <Route path="/espace/suivi" element={<Protege><Suivi /></Protege>} />
          <Route path="/espace/rapports" element={<Protege><Rapports /></Protege>} />
          <Route path="/espace/journal" element={<Protege><Journal /></Protege>} />
          {/* Historique est fusionné dans Suivi (onglet Chronologie) */}
          <Route path="/espace/chronologie" element={<Navigate to="/espace/suivi?onglet=chronologie" replace />} />
          <Route path="/espace/profil" element={<Protege><Profile /></Protege>} />
          <Route path="/espace/urgence" element={<Protege><Emergency /></Protege>} />
          <Route path="*" element={<Introuvable />} />
        </Route>
      </Routes>
    </>
  )
}
