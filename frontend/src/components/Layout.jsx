import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useMedia, usePrefs } from '../context/PrefsContext.jsx'
import { dateCourte } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import ProfilAvatar from './ProfilAvatar.jsx'
import Icon, { Logo } from './Icon.jsx'

/** Entrées de la navigation de l'espace patient (même ordre partout). */
export const NAV = [
  { to: '/espace', label: 'Accueil', icon: 'home', end: true },
  { to: '/espace/assistant', label: 'Assistant IA', icon: 'chat' },
  { to: '/espace/ecg', label: 'Analyse ECG', icon: 'pulse', badge: true },
  { to: '/espace/suivi', label: 'Suivi', icon: 'calendar' },
  { to: '/espace/rapports', label: 'Rapports', icon: 'report' },
  { to: '/espace/profil', label: 'Paramètres', icon: 'settings' },
]

export function UrgencePill({ court = false }) {
  return (
    <a className="urgence-pill" href="tel:190" aria-label="Urgence : appeler le 190">
      <Icon name="phone" size={18} /> {court ? '190' : t('urgence.appeler')}
    </a>
  )
}

function BoutonTheme() {
  const { prefs, set } = usePrefs()
  const sombre = prefs.theme === 'dark'
  return (
    <button type="button" className="btn btn-ghost icon-btn topbar-btn" aria-pressed={sombre} aria-label={t('prefs.theme')}
      title={sombre ? 'Passer en mode clair' : 'Passer en mode sombre'} onClick={() => set('theme', sombre ? 'light' : 'dark')}>
      <Icon name={sombre ? 'sun' : 'moon'} />
    </button>
  )
}

export function BoutonLectureFacile({ texte = true }) {
  const { prefs, toggle } = usePrefs()
  return (
    <button type="button" className={`btn btn-ghost topbar-btn easy-btn ${texte ? '' : 'icon-btn'}`} aria-pressed={prefs.easy} onClick={() => toggle('easy')}
      data-testid="toggle-easy" aria-label={t('prefs.lectureFacile')} title={t('prefs.lectureFacile')}>
      <Icon name="eye" /> {texte && <span className="label-txt">{t('prefs.lectureFacile')}</span>}
    </button>
  )
}

export function TailleTexte() {
  const { prefs, set } = usePrefs()
  return (
    <div className="segmented hide-easy" role="group" aria-label={t('prefs.taille')}>
      <button type="button" aria-pressed={prefs.text === 'small'} onClick={() => set('text', 'small')} aria-label={t('prefs.petit')}>A-</button>
      <button type="button" aria-pressed={prefs.text === 'normal'} onClick={() => set('text', 'normal')} aria-label={t('prefs.normal')}>A</button>
      <button type="button" aria-pressed={prefs.text === 'large'} onClick={() => set('text', 'large')} aria-label={t('prefs.grand')}>A+</button>
    </div>
  )
}

/** Ferme un menu au clic extérieur ou avec Échap. */
function usePopover() {
  const [ouvert, setOuvert] = useState(false)
  const ref = useRef(null)
  const loc = useLocation()
  useEffect(() => setOuvert(false), [loc.pathname])
  useEffect(() => {
    if (!ouvert) return undefined
    const clic = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false) }
    const echap = (e) => { if (e.key === 'Escape') setOuvert(false) }
    document.addEventListener('pointerdown', clic)
    document.addEventListener('keydown', echap)
    return () => { document.removeEventListener('pointerdown', clic); document.removeEventListener('keydown', echap) }
  }, [ouvert])
  return { ouvert, setOuvert, ref }
}

export { initiales } from './ProfilAvatar.jsx'

/* ---------------------------------------------------------------- Espace public */

// Sections de la page d'accueil publique, dans l'ordre de la page.
const SECTIONS = [
  ['haut', 'Accueil'], ['fonctionnalites', 'Fonctionnalités'], ['comment', 'Comment ça marche'],
  ['assistante', 'Assistante IA'], ['securite', 'Sécurité'], ['faq', 'FAQ'],
]

/** Section visible à l'écran (pour surligner le bon lien). */
function useSectionActive(actif) {
  const [id, setId] = useState('haut')
  useEffect(() => {
    if (!actif) return undefined
    let raf = 0
    const calcule = () => {
      raf = 0
      const bas = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
      let courant = 'haut'
      for (const [k] of SECTIONS) {
        const el = document.getElementById(k)
        if (el && el.getBoundingClientRect().top <= 140) courant = k
      }
      // En bas de page, la dernière section peut ne jamais atteindre le haut de l'écran.
      if (bas && document.getElementById('faq')?.getBoundingClientRect().top < window.innerHeight) courant = 'faq'
      setId(courant)
    }
    const surScroll = () => { if (!raf) raf = requestAnimationFrame(calcule) }
    calcule()
    window.addEventListener('scroll', surScroll, { passive: true })
    window.addEventListener('resize', surScroll)
    return () => { window.removeEventListener('scroll', surScroll); window.removeEventListener('resize', surScroll); if (raf) cancelAnimationFrame(raf) }
  }, [actif])
  return id
}

function EnTetePublic() {
  const { user } = useAuth()
  const [ouvert, setOuvert] = useState(false)
  const loc = useLocation()
  const surAccueil = loc.pathname === '/'
  const active = useSectionActive(surAccueil)
  useEffect(() => setOuvert(false), [loc.pathname, loc.hash])
  return (
    <header className="public-header">
      <div className="container">
        <Link className="brand" to={user ? '/espace' : '/'}>
          <span className="brand-mark"><Logo uid="pub" /></span> <span>CorIA</span>
        </Link>
        <nav id="nav-principale" className="nav nav-sections" data-open={ouvert} aria-label="Sections de la page d’accueil">
          {SECTIONS.map(([id, lib]) => (
            <Link key={id} to={id === 'haut' ? '/' : `/#${id}`} aria-current={surAccueil && active === id ? 'true' : undefined}
              onClick={() => { if (surAccueil && id === 'haut') window.scrollTo({ top: 0, behavior: 'smooth' }) }}>{lib}</Link>
          ))}
          {/* Petits écrans : le bouton thème passe dans le menu pour que « Se connecter » tienne sur la ligne */}
          <div className="nav-theme-mobile"><BoutonTheme /> <span aria-hidden="true">Thème clair / sombre</span></div>
        </nav>
        <div className="tools">
          <span className="theme-large"><BoutonTheme /></span>
          {user ? (
            <Link className="btn" to="/espace">Ouvrir mon espace</Link>
          ) : (
            <>
              <Link className="btn hide-mobile-inline" to="/inscription">Créer mon espace</Link>
              <Link className="btn btn-secondary" to="/connexion"><Icon name="user" size={18} /> {t('nav.connexion')}</Link>
            </>
          )}
          <button type="button" className="btn btn-ghost icon-btn menu-toggle" aria-expanded={ouvert} aria-controls="nav-principale"
            aria-label="Menu des sections" onClick={() => setOuvert(!ouvert)}>
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </header>
  )
}

function CadrePublic() {
  const loc = useLocation()
  // Inscription et connexion : page plein écran, seul le logo reste (pas d'en-tête ni de pied de page)
  if (['/connexion', '/inscription'].includes(loc.pathname)) {
    return <main id="contenu" tabIndex={-1}><Outlet /></main>
  }
  return (
    <>
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      <EnTetePublic />
      <main id="contenu" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container row between">
          <span>{t('commun.nonDiagnostic')} En cas d'urgence : <a href="tel:190">190</a>.</span>
          <span>Projet de recherche CorIA · <Link to="/#confidentialite">Confidentialité</Link></span>
        </div>
      </footer>
    </>
  )
}

/* ---------------------------------------------------------------- Espace patient */

function LienNav({ item, mini, enAttente }) {
  return (
    <NavLink to={item.to} end={item.end} className="side-link" title={mini ? item.label : undefined}>
      <span className="side-ico"><Icon name={item.icon} /></span>
      <span className={mini ? 'sr-only' : 'side-label'}>{item.label}</span>
      {item.badge && enAttente && <span className="nav-badge" aria-label="ECG en attente" data-testid="badge-ecg">1</span>}
    </NavLink>
  )
}

function BarreLaterale() {
  const { user, demande, deconnexion } = useAuth()
  const { prefs, toggle } = usePrefs()
  const nav = useNavigate()
  const etroit = !useMedia('(min-width: 1200px)')
  const mini = prefs.mini || etroit
  const enAttente = demande?.statut === 'en_attente'
  return (
    <aside className="sidebar" data-mini={mini} aria-label="Barre latérale">
      <Link to="/espace" className="side-brand" aria-label={mini ? 'CorIA, accueil de mon espace' : undefined}>
        <Logo size={mini ? 40 : 48} uid="side" />
        {!mini && <span className="side-brand-txt"><strong>CorIA</strong><small>Comprendre. Suivre. Prendre soin.</small></span>}
      </Link>
      <nav aria-label="Navigation principale" className="side-nav">
        {NAV.map((item) => <LienNav key={item.to} item={item} mini={mini} enAttente={enAttente} />)}
      </nav>
      {!mini && (
        <div className="side-deco" aria-hidden="true">
          <svg viewBox="0 0 212 90">
            <path className="fond" d="M0 50 H60 L70 50 L76 34 L84 70 L92 16 L100 62 L106 50 H212" />
            <path className="trace" d="M0 50 H60 L70 50 L76 34 L84 70 L92 16 L100 62 L106 50 H140" />
          </svg>
        </div>
      )}
      <div className="side-bottom">
        <Link to="/espace/urgence" className="side-urgence" title={mini ? t('nav.fiche') : undefined}>
          <span className="side-ico"><Icon name="shieldCheck" /></span>
          <span className={mini ? 'sr-only' : 'side-label'}>{t('nav.fiche')}</span>
        </Link>
        <Link to="/espace/profil" className="side-profile" title={mini ? 'Mon profil' : undefined}>
          <ProfilAvatar user={user} taille={40} />
          <span className={mini ? 'sr-only' : 'side-profile-txt'}>
            <strong>{user?.display_name || 'Mon profil'}</strong>
            <small>Patient · mon profil</small>
          </span>
        </Link>
        <button type="button" className="side-logout" onClick={async () => { nav('/'); await deconnexion() }}
          title={mini ? t('nav.deconnexion') : undefined}>
          <span className="side-ico"><Icon name="logout" /></span>
          <span className={mini ? 'sr-only' : 'side-label'}>{t('nav.deconnexion')}</span>
        </button>
        {!etroit && (
          <button type="button" className="side-collapse" onClick={() => toggle('mini')} aria-pressed={!!prefs.mini}
            aria-label={prefs.mini ? 'Déplier la barre latérale' : 'Réduire la barre latérale'} title={prefs.mini ? 'Déplier' : 'Réduire'}>
            <Icon name="sidebar" size={20} />
          </button>
        )}
      </div>
    </aside>
  )
}

function Notifications() {
  const { demande } = useAuth()
  const { ouvert, setOuvert, ref } = usePopover()
  const liste = demande?.statut === 'en_attente'
    ? [{ id: 'demande', icon: 'pulse', titre: 'Votre ECG est attendu', texte: `Demandé le ${dateCourte(demande.created_at)}. Importez-le dès qu’il est prêt.`, lien: '/espace/ecg/import' }]
    : []
  return (
    <div className="popover-wrap" ref={ref}>
      <button type="button" className="btn btn-ghost icon-btn topbar-btn" aria-expanded={ouvert}
        aria-label={`Notifications${liste.length ? ` : ${liste.length} nouvelle` : ''}`} onClick={() => setOuvert(!ouvert)}>
        <Icon name="bell" />
        {liste.length > 0 && <span className="notif-dot" aria-hidden="true" />}
      </button>
      {ouvert && (
        <div className="popover popover-notifs" role="region" aria-label="Notifications">
          <strong className="popover-title">Notifications</strong>
          {liste.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>Aucune nouvelle notification.</p>
          ) : liste.map((n) => (
            <Link key={n.id} to={n.lien} className="notif-item">
              <span className="ico"><Icon name={n.icon} size={20} /></span>
              <span><strong>{n.titre}</strong><br /><span className="small muted">{n.texte}</span></span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}

function MenuUtilisateur() {
  const { user } = useAuth()
  const { ouvert, setOuvert, ref } = usePopover()
  return (
    <div className="popover-wrap" ref={ref}>
      <button type="button" className="user-btn" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)} aria-label={`${user?.display_name || user?.email || 'Mon'} : menu du compte`}>
        <ProfilAvatar user={user} taille={40} />
        <span className="user-btn-txt hide-mobile">{user?.display_name || user?.email}</span>
        <Icon name="chevronDown" size={18} />
      </button>
      {ouvert && (
        <div className="popover popover-user" role="region" aria-label="Compte et affichage">
          <div className="popover-id">
            <ProfilAvatar user={user} taille={48} />
            <strong>{user?.display_name || 'Mon compte'}</strong>
            <span className="small muted">{user?.email}</span>
          </div>
          <Link to="/espace/profil" className="menu-item"><Icon name="user" size={20} /> Mon profil et ma photo</Link>
          <Link to="/espace/profil#apparence-coria" className="menu-item"><Icon name="sparkle" size={20} /> Visage de CorIA</Link>
          <Link to="/espace/urgence" className="menu-item"><Icon name="shieldCheck" size={20} /> {t('nav.fiche')}</Link>
          <div className="menu-sep" />
          <span className="small muted">{t('prefs.taille')}</span>
          <TailleTexte />
        </div>
      )}
    </div>
  )
}

function BarreHaute({ mobile }) {
  return (
    <header className="topbar">
      {mobile && (
        <Link to="/espace" className="brand brand-sm" aria-label="CorIA, accueil de mon espace">
          <span className="brand-mark"><Logo size={34} uid="top" /></span> <span>CorIA</span>
        </Link>
      )}
      <div className="topbar-actions">
        <UrgencePill court={mobile} />
        <BoutonLectureFacile texte={false} />
        <BoutonTheme />
        <Notifications />
        <MenuUtilisateur />
      </div>
    </header>
  )
}

function NavMobile() {
  const { demande, deconnexion } = useAuth()
  const [plus, setPlus] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => setPlus(false), [loc.pathname])
  const enAttente = demande?.statut === 'en_attente'
  const courts = { '/espace': 'Accueil', '/espace/assistant': 'Assistant', '/espace/ecg': 'ECG', '/espace/suivi': 'Suivi' }
  return (
    <>
      <nav className="bottom-nav" aria-label="Navigation principale">
        {NAV.slice(0, 4).map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="bottom-link">
            <Icon name={item.icon} />
            <span>{courts[item.to]}</span>
            {item.badge && enAttente && <span className="nav-badge" aria-label="ECG en attente" data-testid="badge-ecg">1</span>}
          </NavLink>
        ))}
        <button type="button" className="bottom-link" aria-expanded={plus} aria-controls="nav-plus" onClick={() => setPlus(!plus)}>
          <Icon name="dots" /><span>Plus</span>
        </button>
      </nav>
      {plus && (
        <div className="sheet-backdrop" onClick={() => setPlus(false)}>
          <div id="nav-plus" className="sheet" role="dialog" aria-label="Plus de rubriques" onClick={(e) => e.stopPropagation()}>
            {NAV.slice(4).map((item) => (
              <NavLink key={item.to} to={item.to} className="menu-item"><Icon name={item.icon} size={20} /> {item.label}</NavLink>
            ))}
            <NavLink to="/espace/urgence" className="menu-item"><Icon name="shieldCheck" size={20} /> {t('nav.fiche')}</NavLink>
            <button type="button" className="menu-item" onClick={async () => { nav('/'); await deconnexion() }}>
              <Icon name="logout" size={20} /> {t('nav.deconnexion')}
            </button>
          </div>
        </div>
      )}
    </>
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

function CadreEspace() {
  const loc = useLocation()
  const large = useMedia('(min-width: 900px)')
  return (
    <div className="app">
      <a className="skip-link" href="#contenu">Aller au contenu</a>
      {large && <BarreLaterale />}
      <div className="app-main">
        <BarreHaute mobile={!large} />
        <main id="contenu" tabIndex={-1} className="app-content">
          {/* clé par section : /espace/assistant → /espace/assistant/:id ne remonte pas la page (saisie conservée) */}
          <div key={loc.pathname.split('/').slice(0, 3).join('/')} className="page-anim"><Outlet /></div>
        </main>
      </div>
      {!large && <NavMobile />}
      <RappelDemande />
    </div>
  )
}

export default function Layout() {
  const { user } = useAuth()
  const loc = useLocation()
  return user && loc.pathname.startsWith('/espace') ? <CadreEspace /> : <CadrePublic />
}
