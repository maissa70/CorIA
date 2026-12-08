import { lazy, Suspense, useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import { useAuth } from './context/AuthContext.jsx'
import { Login, Register } from './pages/Auth.jsx'
import Landing from './pages/Landing.jsx'

// L'espace patient est chargé à la demande : la page d'accueil reste légère.
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const Assistant = lazy(() => import('./pages/Assistant.jsx'))
const EcgImport = lazy(() => import('./pages/EcgImport.jsx'))
const EcgResult = lazy(() => import('./pages/EcgResult.jsx'))
const Compare = lazy(() => import('./pages/Compare.jsx'))
const Journal = lazy(() => import('./pages/Journal.jsx'))
const Timeline = lazy(() => import('./pages/Timeline.jsx'))
const Profile = lazy(() => import('./pages/Profile.jsx'))
const Emergency = lazy(() => import('./pages/Emergency.jsx'))

function Chargement() {
  return <div className="container page" role="status" aria-live="polite">Chargement…</div>
}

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
  }, [loc.pathname, loc.hash])
  return null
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
          <Route path="/espace/ecg/import" element={<Protege><EcgImport /></Protege>} />
          <Route path="/espace/ecg/comparer" element={<Protege><Compare /></Protege>} />
          <Route path="/espace/ecg/:id" element={<Protege><EcgResult /></Protege>} />
          <Route path="/espace/journal" element={<Protege><Journal /></Protege>} />
          <Route path="/espace/chronologie" element={<Protege><Timeline /></Protege>} />
          <Route path="/espace/profil" element={<Protege><Profile /></Protege>} />
          <Route path="/espace/urgence" element={<Protege><Emergency /></Protege>} />
          <Route path="*" element={<div className="container page"><h1>Page introuvable</h1><p><a href="/">Revenir à l'accueil</a></p></div>} />
        </Route>
      </Routes>
    </>
  )
}
