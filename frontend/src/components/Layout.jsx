import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { dateCourte } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import Icon from './Icon.jsx'

export function EmergencyBar() {
  return (
    <div className="emergency-bar" role="region" aria-label="Urgence">
      <div className="container">
        <span><Icon name="alert" size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> {t('urgence.bandeau')}</span>
        <a href="tel:190"><Icon name="phone" size={18} /> {t('urgence.appeler')}</a>
      </div>
    </div>
  )
}

function PrefsTools() {
  const { prefs, set, toggle } = usePrefs()
  return (
    <div className="tools">
      <button type="button" className="btn btn-ghost icon-btn" aria-pressed={prefs.easy} onClick={() => toggle('easy')} data-testid="toggle-easy" aria-label={t('prefs.lectureFacile')}>
        <Icon name="eye" /> <span>{t('prefs.lectureFacile')}</span>
      </button>
      <div className="segmented hide-easy" role="group" aria-label={t('prefs.taille')}>
        <button type="button" aria-pressed={prefs.text === 'small'} onClick={() => set('text', 'small')} aria-label={t('prefs.petit')}>A-</button>
        <button type="button" aria-pressed={prefs.text === 'normal'} onClick={() => set('text', 'normal')} aria-label={t('prefs.normal')}>A</button>
        <button type="button" aria-pressed={prefs.text === 'large'} onClick={() => set('text', 'large')} aria-label={t('prefs.grand')}>A+</button>
      </div>
      <button type="button" className="btn btn-ghost icon-btn" aria-pressed={prefs.theme === 'dark'}
        onClick={() => set('theme', prefs.theme === 'dark' ? 'light' : 'dark')} aria-label={t('prefs.theme')}>
        <Icon name={prefs.theme === 'dark' ? 'sun' : 'moon'} />
      </button>
    </div>
  )
}

function Header() {
  const { user, demande, deconnexion } = useAuth()
  const [ouvert, setOuvert] = useState(false)
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => setOuvert(false), [loc.pathname])
  const enAttente = demande?.statut === 'en_attente'
  return (
    <header className={`site-header ${user ? 'header-app' : ''}`}>
      <div className="container">
        <Link className="brand" to={user ? '/espace' : '/'}>
          <span className="brand-mark"><Icon name="heart" size={22} /></span> CorIA
        </Link>
        <button type="button" className="btn btn-ghost icon-btn menu-toggle" aria-expanded={ouvert} aria-controls="nav-principale" onClick={() => setOuvert(!ouvert)}>
          <Icon name="menu" /> Menu
        </button>
        <nav id="nav-principale" className="nav" data-open={ouvert} aria-label="Navigation principale">
          {user ? (
            <>
              <NavLink to="/espace" end><Icon name="heart" size={18} /> {t('nav.dashboard')}</NavLink>
              <NavLink to="/espace/assistant"><Icon name="chat" size={18} /> {t('nav.assistant')}</NavLink>
              <NavLink to="/espace/ecg/import">
                <Icon name="pulse" size={18} /> {t('nav.ecg')}
                {enAttente && <span className="nav-badge" aria-label="ECG en attente" data-testid="badge-ecg">1</span>}
              </NavLink>
              <NavLink to="/espace/journal" className="hide-easy"><Icon name="book" size={18} /> {t('nav.journal')}</NavLink>
              <NavLink to="/espace/chronologie" className="hide-easy"><Icon name="clock" size={18} /> {t('nav.chronologie')}</NavLink>
              <NavLink to="/espace/urgence"><Icon name="phone" size={18} /> {t('nav.fiche')}</NavLink>
              <NavLink to="/espace/profil"><Icon name="user" size={18} /> {t('nav.profil')}</NavLink>
              <button type="button" className="btn btn-ghost" onClick={async () => { nav('/'); await deconnexion() }}>{t('nav.deconnexion')}</button>
            </>
          ) : (
            <>
              <NavLink to="/" end>{t('nav.accueil')}</NavLink>
              <NavLink to="/connexion">{t('nav.connexion')}</NavLink>
              <Link className="btn" to="/inscription">{t('nav.inscription')}</Link>
            </>
          )}
        </nav>
        <PrefsTools />
      </div>
    </header>
  )
}

/** Rappel affiché une fois par session de navigation quand une demande d'ECG est en attente. */
function RappelDemande() {
  const { demande } = useAuth()
  const nav = useNavigate()
  const cle = demande ? `coria.rappel.${demande.id}` : ''
  const [vu, setVu] = useState(() => (cle ? sessionStorage.getItem(cle) === '1' : true))
  useEffect(() => { setVu(cle ? sessionStorage.getItem(cle) === '1' : true) }, [cle])
  if (!demande || demande.statut !== 'en_attente' || vu) return null
  const fermer = () => { sessionStorage.setItem(cle, '1'); setVu(true) }
  return (
    <ConfirmDialog open titre="Votre ECG est attendu" confirmer="Importer mon ECG" annuler="Plus tard"
      onConfirm={() => { fermer(); nav('/espace/ecg/import') }} onCancel={fermer}>
      <p data-testid="rappel-ecg">{t('demande.texte', { date: dateCourte(demande.created_at) })}</p>
    </ConfirmDialog>
  )
}

export default function Layout() {
  const { user } = useAuth()
  return (
    <>
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <EmergencyBar />
      <Header />
      {user && <RappelDemande />}
      <main id="contenu" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container row" style={{ justifyContent: 'space-between' }}>
          <span>{t('commun.nonDiagnostic')} En cas d'urgence : <a href="tel:190">190</a>.</span>
          <span>Projet de recherche CorIA · <Link to="/#confidentialite">Confidentialité</Link></span>
        </div>
      </footer>
    </>
  )
}
