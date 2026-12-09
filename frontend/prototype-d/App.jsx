// Maquette navigable de la direction D. Routage par ancre (#/…) pour rester indépendante de l'application.
import { useEffect, useRef, useState } from 'react'
import { PATIENT } from './data.js'
import { DemoProvider, PrefsProvider, useDemo, usePrefs } from './prefs.jsx'
import Accueil from './screens/Accueil.jsx'
import Aujourdhui from './screens/Aujourdhui.jsx'
import Chat from './screens/Chat.jsx'
import Moi from './screens/Moi.jsx'
import Resultat from './screens/Resultat.jsx'
import Suivi from './screens/Suivi.jsx'
import { Icon, Logo, Modale, Segmente, ToastProvider } from './ui.jsx'

export const NAV = [
  ['aujourdhui', 'sun', 'Aujourd’hui'],
  ['coria', 'chat', 'Parler à CorIA'],
  ['ecg', 'ecg', 'Mes ECG'],
  ['suivi', 'suivi', 'Mon suivi'],
  ['moi', 'moi', 'Moi'],
]
const ECRANS = { aujourdhui: Aujourdhui, coria: Chat, ecg: Resultat, suivi: Suivi, moi: Moi }
const TITRES = { '': 'Accueil', aujourdhui: 'Aujourd’hui', coria: 'Parler à CorIA', ecg: 'Résultat ECG', suivi: 'Mon suivi', moi: 'Moi' }

function useRoute() {
  const lire = () => window.location.hash.replace(/^#\/?/, '').split('?')[0]
  const [r, setR] = useState(lire)
  useEffect(() => {
    const f = () => setR(lire())
    window.addEventListener('hashchange', f)
    return () => window.removeEventListener('hashchange', f)
  }, [])
  return r
}

export function ReglagesAffichage() {
  const { prefs, maj } = usePrefs()
  return (
    <div className="reglages">
      <div className="reglage"><span id="rg-theme">Thème</span>
        <Segmente label="Thème" valeur={prefs.theme} onChange={(v) => maj({ theme: v })} options={[['clair', 'Clair'], ['dark', 'Sombre']]} /></div>
      <div className="reglage"><span>Taille du texte</span>
        <Segmente label="Taille du texte" valeur={prefs.texte} onChange={(v) => maj({ texte: v })} options={[['normal', 'A'], ['grand', 'A+'], ['tres-grand', 'A++']]} /></div>
      <label className="reglage interrupteur"><span><strong>Lecture facile</strong><small>Phrases courtes, texte plus grand, l’essentiel seulement.</small></span>
        <input type="checkbox" role="switch" checked={prefs.facile} onChange={(e) => maj({ facile: e.target.checked })} /></label>
      <label className="reglage interrupteur"><span><strong>Animations</strong><small>Battement du cœur et transitions douces.</small></span>
        <input type="checkbox" role="switch" checked={prefs.mouvement} onChange={(e) => maj({ mouvement: e.target.checked })} /></label>
    </div>
  )
}

function Navigation({ route, variante }) {
  return (
    <nav className={`nav nav-${variante}`} aria-label="Navigation principale">
      <ul>
        {NAV.map(([id, icone, libelle]) => (
          <li key={id}><a href={`#/${id}`} className="nav-lien" aria-current={route === id ? 'page' : undefined}><Icon name={icone} /><span>{libelle}</span></a></li>
        ))}
      </ul>
    </nav>
  )
}

function PanneauDemo() {
  const { etat, setEtat } = useDemo()
  const [ouvert, setOuvert] = useState(false)
  if (new URLSearchParams(window.location.search).has('capture')) return null
  return (
    <div className="demo">
      <button type="button" className="demo-bouton" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>
        <Icon name="sparkle" className="ic-sm" /> Maquette
      </button>
      {ouvert && (
        <div className="demo-panneau" role="group" aria-label="Panneau de démonstration (hors produit)">
          <p className="t-meta">Panneau de démonstration, hors produit. Affiche les états des écrans.</p>
          {[['normal', 'Données'], ['chargement', 'Chargement'], ['vide', 'État vide'], ['erreur', 'Erreur']].map(([v, l]) => (
            <label key={v} className="demo-option"><input type="radio" name="demo" checked={etat === v} onChange={() => setEtat(v)} /> {l}</label>
          ))}
          <a className="lien" href="#/">Accueil public</a>
        </div>
      )}
    </div>
  )
}

function Application() {
  const route = useRoute()
  const [reglages, setReglages] = useState(false)
  const main = useRef(null)
  const Ecran = ECRANS[route]

  useEffect(() => {
    document.title = `${TITRES[route] ?? 'CorIA'} · CorIA`
    window.scrollTo(0, 0)
    main.current?.querySelector('h1')?.focus({ preventScroll: true })
  }, [route])

  if (!Ecran) return <><Accueil /><PanneauDemo /></>

  return (
    <div className="app">
      <a className="evitement" href="#contenu" onClick={(e) => { e.preventDefault(); main.current?.querySelector('h1')?.focus() }}>Aller au contenu</a>
      <aside className="barre">
        <a href="#/aujourdhui" className="barre-logo" aria-label="CorIA, Aujourd’hui"><Logo inverse /></a>
        <Navigation route={route} variante="laterale" />
        <div className="barre-pied">
          <button type="button" className="barre-reglages" onClick={() => setReglages(true)}><Icon name="reglages" /><span>Affichage</span></button>
          <a href="#/moi" className="barre-profil"><span className="avatar" aria-hidden="true">{PATIENT.initiales}</span><span><strong>{PATIENT.prenom} M.</strong><small>Mon profil</small></span></a>
        </div>
      </aside>
      <div className="cadre">
        <header className="barre-haut">
          <a href="#/aujourdhui" className="barre-haut-logo" aria-label="CorIA, Aujourd’hui"><Logo /></a>
          <div className="barre-haut-actions">
            <button type="button" className="btn btn-quiet icon-btn barre-haut-reglages" aria-label="Réglages d’affichage" onClick={() => setReglages(true)}><Icon name="reglages" /></button>
            <a className="urgence" href="tel:190" aria-label="Urgence 190 : appeler"><Icon name="phone" className="ic-sm" /><span><span className="urgence-mot">Urgence </span>190</span></a>
          </div>
        </header>
        <main id="contenu" ref={main} className="page" key={route}><Ecran /></main>
      </div>
      <Navigation route={route} variante="onglets" />
      {reglages && <Modale titre="Affichage" onFermer={() => setReglages(false)}><ReglagesAffichage /></Modale>}
      <PanneauDemo />
    </div>
  )
}

export default function App() {
  return (
    <PrefsProvider><DemoProvider><ToastProvider><Application /></ToastProvider></DemoProvider></PrefsProvider>
  )
}
