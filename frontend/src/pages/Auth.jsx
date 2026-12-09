import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import EcgLine from '../components/EcgLine.jsx'
import Icon, { Logo } from '../components/Icon.jsx'
import { useAuth } from '../context/AuthContext.jsx'

function Aside() {
  return (
    <aside className="auth-aside ecg-paper">
      <span className="row" style={{ gap: 10, fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.4rem' }}><Logo size={40} uid="auth" /> CorIA</span>
      <span className="eyebrow">Votre santé, votre parcours</span>
      <h2>Un cœur. Une histoire. Votre espace.</h2>
      <ul className="stack" style={{ listStyle: 'none', padding: 0 }}>
        <li className="row"><Icon name="chat" /> Une cardiologue virtuelle pour vous orienter</li>
        <li className="row"><Icon name="pulse" /> L'analyse de vos ECG numériques, expliquée</li>
        <li className="row"><Icon name="shield" /> Vos données protégées, exportables et supprimables</li>
      </ul>
      <div style={{ height: 90 }}><EcgLine battements={4} className="" /></div>
    </aside>
  )
}

function Erreur({ message }) {
  if (!message) return null
  return <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{message}</p></div>
}

export function Login() {
  const { connexion } = useAuth()
  const nav = useNavigate()
  const loc = useLocation()
  const [f, setF] = useState({ email: '', password: '' })
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const soumettre = async (e) => {
    e.preventDefault()
    setErreur('')
    setEnvoi(true)
    try {
      await connexion(f.email.trim(), f.password)
      nav(loc.state?.from ?? '/espace', { replace: true })
    } catch (err) {
      setErreur(err.message)
    } finally {
      setEnvoi(false)
    }
  }
  return (
    <div className="auth">
      <Aside />
      <div className="auth-main">
        <form className="card auth-card stack" onSubmit={soumettre} noValidate aria-labelledby="titre-connexion">
          <h1 id="titre-connexion" style={{ fontSize: 'var(--fs-xl)' }}>Se connecter</h1>
          <Erreur message={erreur} />
          <div className="field">
            <label htmlFor="email">Adresse e-mail</label>
            <input id="email" className="input" type="email" autoComplete="email" required value={f.email}
              onChange={(e) => setF({ ...f, email: e.target.value })} />
          </div>
          <div className="field">
            <label htmlFor="password">Mot de passe</label>
            <input id="password" className="input" type="password" autoComplete="current-password" required value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })} />
          </div>
          <button className="btn btn-lg btn-block" type="submit" disabled={envoi}>{envoi ? 'Connexion…' : 'Se connecter'}</button>
          <p className="small">Pas encore de compte ? <Link to="/inscription">Créer un compte</Link></p>
        </form>
      </div>
    </div>
  )
}

export function Register() {
  const { inscription } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({ display_name: '', email: '', password: '', confirmation: '', sante: false, llm: false })
  const [erreurs, setErreurs] = useState({})
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const valider = () => {
    const er = {}
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) er.email = 'Saisissez une adresse e-mail valide, par exemple nom@exemple.com.'
    if (f.password.length < 8) er.password = 'Choisissez un mot de passe d’au moins 8 caractères.'
    if (f.confirmation !== f.password) er.confirmation = 'Les deux mots de passe ne sont pas identiques.'
    if (!f.sante) er.sante = 'Cochez cette case pour créer votre compte : CorIA a besoin de votre accord pour traiter vos données de santé.'
    setErreurs(er)
    return Object.keys(er).length === 0
  }
  const soumettre = async (e) => {
    e.preventDefault()
    setErreur('')
    if (!valider()) return
    setEnvoi(true)
    try {
      await inscription({ email: f.email.trim(), password: f.password, display_name: f.display_name.trim(),
        consentement_donnees_sante: f.sante, consentement_llm: f.llm })
      nav('/espace', { replace: true })
    } catch (err) {
      setErreur(err.message)
    } finally {
      setEnvoi(false)
    }
  }
  const champ = (id, label, type, auto, hint) => (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      <input id={id} className="input" type={type} autoComplete={auto} value={f[id]} onChange={maj(id)}
        aria-invalid={!!erreurs[id]} aria-describedby={[hint && `${id}-hint`, erreurs[id] && `${id}-err`].filter(Boolean).join(' ') || undefined} />
      {erreurs[id] && <span className="error-text" id={`${id}-err`}><Icon name="alert" size={18} /> {erreurs[id]}</span>}
    </div>
  )
  return (
    <div className="auth">
      <Aside />
      <div className="auth-main">
        <form className="card auth-card stack" onSubmit={soumettre} noValidate aria-labelledby="titre-inscription">
          <h1 id="titre-inscription" style={{ fontSize: 'var(--fs-xl)' }}>Créer mon espace</h1>
          <Erreur message={erreur} />
          {champ('display_name', 'Prénom (facultatif)', 'text', 'given-name')}
          {champ('email', 'Adresse e-mail', 'email', 'email')}
          {champ('password', 'Mot de passe', 'password', 'new-password', 'Au moins 8 caractères.')}
          {champ('confirmation', 'Confirmer le mot de passe', 'password', 'new-password')}
          <fieldset className="stack">
            <legend>Vos accords</legend>
            <label className="check">
              <input type="checkbox" checked={f.sante} onChange={maj('sante')} aria-invalid={!!erreurs.sante} aria-describedby={erreurs.sante ? 'sante-err' : undefined} />
              <span><strong>J'accepte que CorIA traite mes données de santé</strong> (conversations, ECG, résultats, journal) pour me fournir le service. Obligatoire. Je peux exporter ou supprimer mes données à tout moment.</span>
            </label>
            {erreurs.sante && <span className="error-text" id="sante-err"><Icon name="alert" size={18} /> {erreurs.sante}</span>}
            <label className="check">
              <input type="checkbox" checked={f.llm} onChange={maj('llm')} />
              <span>J'accepte que mes messages et un résumé anonyme de mes résultats (sans nom ni signal) soient envoyés au service d'IA externe Groq pour me répondre. Facultatif, modifiable plus tard. Sans cet accord, l'assistant ne peut pas converser, mais les signes d'urgence restent détectés.</span>
            </label>
          </fieldset>
          <button className="btn btn-lg btn-block" type="submit" disabled={envoi}>{envoi ? 'Création…' : 'Créer mon compte'}</button>
          <p className="small">Déjà inscrit ? <Link to="/connexion">Se connecter</Link></p>
        </form>
      </div>
    </div>
  )
}
