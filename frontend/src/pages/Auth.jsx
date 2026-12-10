import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Icon, { Logo } from '../components/Icon.jsx'
import { useAuth } from '../context/AuthContext.jsx'

/* Inscription et connexion : fond illustré plein écran, formulaire en verre dépoli à droite.
   Erreurs : sous chaque champ (hauteur réservée, pas de saut de mise en page), résumé avec liens
   près du bouton, focus sur le premier champ en erreur. Les erreurs du serveur arrivent par champ. */

/** Nom du champ côté serveur → identifiant du champ du formulaire. */
const CHAMP_SERVEUR = { email: 'email', password: 'password', display_name: 'display_name', consentement_donnees_sante: 'sante' }

function CadreAuth({ onglet, titreId, onSubmit, children }) {
  return (
    <div className="auth-page">
      <section className="auth-logo">
        <Link to="/" className="auth-brand"><Logo size={36} uid="auth" /> CorIA</Link>
      </section>
      <section className="auth-panneau">
        <form className="auth-verre" onSubmit={onSubmit} noValidate aria-labelledby={titreId}>
          <nav className="auth-onglets" aria-label="Choisir entre inscription et connexion">
            <Link to="/inscription" aria-current={onglet === 'inscription' ? 'page' : undefined}>Créer un compte</Link>
            <Link to="/connexion" aria-current={onglet === 'connexion' ? 'page' : undefined}>Se connecter</Link>
          </nav>
          {children}
          <p className="auth-mention">CorIA n’est pas un dispositif médical. Urgence : <a href="tel:190">190</a>.</p>
        </form>
      </section>
    </div>
  )
}

/** Champ texte avec erreur dessous (emplacement réservé). */
function Champ({ id, label, facultatif, erreur, aide, children }) {
  const decrit = [aide && `${id}-aide`, erreur && `${id}-err`].filter(Boolean).join(' ') || undefined
  return (
    <div className="auth-champ" data-erreur={!!erreur}>
      <label htmlFor={id}>{label}{facultatif && <span className="facultatif"> (facultatif)</span>}</label>
      {children({ 'aria-invalid': !!erreur, 'aria-describedby': decrit })}
      {aide}
      <span className="auth-err" id={`${id}-err`}>{erreur && <><Icon name="alert" size={16} /> {erreur}</>}</span>
    </div>
  )
}

/** Force indicative du mot de passe (0 à 4) et son libellé. */
export function forceMotDePasse(mdp) {
  if (!mdp) return { niveau: 0, texte: '8 caractères minimum' }
  if (mdp.length < 8) return { niveau: 1, texte: 'Trop court · 8 caractères minimum' }
  let n = 2
  if (mdp.length >= 12) n++
  if (/[A-Z]/.test(mdp) && /[a-z]/.test(mdp) && /\d/.test(mdp)) n++
  if (/[^A-Za-z0-9]/.test(mdp)) n++
  n = Math.min(4, n)
  return { niveau: n, texte: n >= 4 ? 'Très bon mot de passe' : n === 3 ? 'Bon mot de passe · 8 caractères minimum' : 'Acceptable · ajoutez des chiffres ou des symboles' }
}

function MotDePasse({ id, valeur, onChange, autoComplete, jauge, aria }) {
  const [visible, setVisible] = useState(false)
  const force = forceMotDePasse(valeur)
  return (
    <>
      <div className="auth-mdp" data-invalide={aria['aria-invalid']}>
        <input id={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete} value={valeur} onChange={onChange} {...aria} />
        <button type="button" className="auth-oeil" aria-pressed={visible} aria-label={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          onClick={() => setVisible(!visible)}>
          <Icon name={visible ? 'eyeOff' : 'eye'} size={20} />
        </button>
      </div>
      {jauge && (
        <div className="auth-force" data-niveau={force.niveau}>
          <div className="barres" aria-hidden="true">{[1, 2, 3, 4].map((i) => <span key={i} data-on={i <= force.niveau} />)}</div>
          <span className="texte" id={`${id}-aide`}>{force.texte}</span>
        </div>
      )}
    </>
  )
}

/** Résumé des erreurs, près du bouton : un lien par champ, qui y place le focus. */
function ResumeErreurs({ erreurs, libelles, general }) {
  const champs = Object.keys(erreurs).filter((k) => libelles[k])
  if (!champs.length && !general) return null
  const aller = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.focus() }
  return (
    <div className="auth-resume" role="alert">
      <Icon name="alert" size={20} />
      <span>
        {general && <>{general}{champs.length > 0 && <br />}</>}
        {champs.length > 0 && <>{champs.length} champ{champs.length > 1 ? 's' : ''} à corriger : {champs.map((k, i) => (
          <span key={k}>{i > 0 && ', '}<a href={`#${k}`} onClick={aller(k)}>{libelles[k]}</a></span>
        ))}</>}
      </span>
    </div>
  )
}

/** Après un envoi refusé, focus sur le premier champ en erreur (dans l'ordre du formulaire). */
function useFocusPremiereErreur(erreurs, ordre, essai) {
  useEffect(() => {
    if (!essai) return
    const premier = ordre.find((k) => erreurs[k])
    if (premier) document.getElementById(premier)?.focus()
  }, [essai])
}

export function Login() {
  const { connexion } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [f, setF] = useState({ email: '', password: '' })
  const [erreurs, setErreurs] = useState({})
  const [general, setGeneral] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [essai, setEssai] = useState(0)
  useFocusPremiereErreur(erreurs, ['email', 'password'], essai)
  const soumettre = async (e) => {
    e.preventDefault()
    setGeneral('')
    const er = {}
    if (!f.email.trim()) er.email = 'Saisissez votre adresse e-mail.'
    if (!f.password) er.password = 'Saisissez votre mot de passe.'
    setErreurs(er)
    if (Object.keys(er).length) { setEssai((n) => n + 1); return }
    setEnvoi(true)
    try {
      await connexion(f.email.trim(), f.password)
      nav(loc.state?.from ?? '/espace', { replace: true })
    } catch (err) {
      const champs = Object.fromEntries(Object.entries(err.champs ?? {}).map(([k, v]) => [CHAMP_SERVEUR[k] ?? k, v]))
      setErreurs(champs)
      setGeneral(Object.keys(champs).length ? '' : err.message)
      setEssai((n) => n + 1)
    } finally {
      setEnvoi(false)
    }
  }
  return (
    <CadreAuth onglet="connexion" titreId="titre-connexion" onSubmit={soumettre}>
      <h1 id="titre-connexion">Se connecter</h1>
      <Champ id="email" label="Adresse e-mail" erreur={erreurs.email}>
        {(aria) => <input id="email" type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} {...aria} />}
      </Champ>
      <Champ id="password" label="Mot de passe" erreur={erreurs.password}>
        {(aria) => <MotDePasse id="password" valeur={f.password} autoComplete="current-password" aria={aria} onChange={(e) => setF({ ...f, password: e.target.value })} />}
      </Champ>
      <ResumeErreurs erreurs={erreurs} libelles={{ email: 'adresse e-mail', password: 'mot de passe' }} general={general} />
      <button className="btn btn-lg btn-block" type="submit" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
      <p className="auth-bascule">Pas encore de compte ? <Link to="/inscription">Créer un compte</Link></p>
    </CadreAuth>
  )
}

const LIBELLES_INSCRIPTION = { display_name: 'prénom', email: 'adresse e-mail', password: 'mot de passe', sante: 'accord sur les données de santé' }

export function Register() {
  const { inscription } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ display_name: '', email: '', password: '', sante: false, llm: false })
  const [erreurs, setErreurs] = useState({})
  const [general, setGeneral] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [essai, setEssai] = useState(0)
  const envoyeUneFois = useRef(false)
  useFocusPremiereErreur(erreurs, ['display_name', 'email', 'password', 'sante'], essai)
  const maj = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setF({ ...f, [k]: v })
    // une fois l'envoi tenté, l'erreur d'un champ disparaît dès qu'il est corrigé
    if (envoyeUneFois.current && erreurs[k]) setErreurs((er) => { const n = { ...er }; delete n[k]; return n })
  }

  const valider = () => {
    const er = {}
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) er.email = 'Saisissez une adresse e-mail valide, par exemple nom@domaine.tn.'
    if (f.password.length < 8) er.password = 'Choisissez un mot de passe d’au moins 8 caractères.'
    if (!f.sante) er.sante = 'Cochez cette case pour créer votre compte : CorIA a besoin de votre accord pour traiter vos données de santé.'
    return er
  }
  const soumettre = async (e) => {
    e.preventDefault()
    envoyeUneFois.current = true
    setGeneral('')
    const er = valider()
    setErreurs(er)
    if (Object.keys(er).length) { setEssai((n) => n + 1); return }
    setEnvoi(true)
    try {
      await inscription({ email: f.email.trim(), password: f.password, display_name: f.display_name.trim(),
        consentement_donnees_sante: f.sante, consentement_llm: f.llm })
      nav('/espace', { replace: true })
    } catch (err) {
      const champs = Object.fromEntries(Object.entries(err.champs ?? {}).map(([k, v]) => [CHAMP_SERVEUR[k] ?? k, v]))
      if (err.status === 409) champs.email = err.message
      else if (err.status === 422 && !Object.keys(champs).length && /accord/i.test(err.message)) champs.sante = err.message
      setErreurs(champs)
      setGeneral(Object.keys(champs).length ? '' : err.message)
      setEssai((n) => n + 1)
    } finally {
      setEnvoi(false)
    }
  }
  return (
    <CadreAuth onglet="inscription" titreId="titre-inscription" onSubmit={soumettre}>
      <h1 id="titre-inscription">Créer mon espace</h1>
      <Champ id="display_name" label="Prénom" facultatif erreur={erreurs.display_name}>
        {(aria) => <input id="display_name" type="text" autoComplete="given-name" value={f.display_name} onChange={maj('display_name')} {...aria} />}
      </Champ>
      <Champ id="email" label="Adresse e-mail" erreur={erreurs.email}>
        {(aria) => <input id="email" type="email" autoComplete="email" value={f.email} onChange={maj('email')} {...aria} />}
      </Champ>
      <Champ id="password" label="Mot de passe" erreur={erreurs.password}>
        {(aria) => <MotDePasse id="password" valeur={f.password} autoComplete="new-password" jauge onChange={maj('password')}
          aria={{ ...aria, 'aria-describedby': ['password-aide', aria['aria-describedby']].filter(Boolean).join(' ') }} />}
      </Champ>
      <fieldset className="auth-accords">
        <legend>Vos accords</legend>
        <label className="auth-check">
          <input id="sante" type="checkbox" checked={f.sante} onChange={maj('sante')} aria-invalid={!!erreurs.sante} aria-describedby={erreurs.sante ? 'sante-err' : undefined} />
          <span><strong>J'accepte que CorIA traite mes données de santé</strong> (conversations, ECG, résultats, journal) pour me fournir le service. Obligatoire. Je peux exporter ou supprimer mes données à tout moment.</span>
        </label>
        <span className="auth-err" id="sante-err">{erreurs.sante && <><Icon name="alert" size={16} /> {erreurs.sante}</>}</span>
        <label className="auth-check">
          <input type="checkbox" checked={f.llm} onChange={maj('llm')} />
          <span>J'accepte que mes messages et un résumé anonyme de mes résultats (sans nom ni signal) soient envoyés au service d'IA externe Groq pour me répondre. Facultatif, modifiable plus tard. Sans cet accord, l'assistant ne peut pas converser, mais les signes d'urgence restent détectés.</span>
        </label>
      </fieldset>
      <ResumeErreurs erreurs={erreurs} libelles={LIBELLES_INSCRIPTION} general={general} />
      <button className="btn btn-lg btn-block" type="submit" disabled={envoi}>{envoi ? 'Création…' : 'Créer mon compte'}</button>
      <p className="auth-bascule">Déjà inscrit ? <Link to="/connexion">Se connecter</Link></p>
    </CadreAuth>
  )
}
