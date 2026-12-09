import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import CoriaAvatar from '../components/CoriaAvatar.jsx'
import ProfilAvatar, { enregistrerPhoto, supprimerPhoto, usePhotoProfil } from '../components/ProfilAvatar.jsx'
import { AVATARS } from '../lib/avatars.js'
import { api, telecharger } from '../lib/api.js'

const VIDE = { display_name: '', age: '', sexe: '', antecedents: '', traitements: '', allergies: '', contact_urgence_nom: '', contact_urgence_tel: '' }

export default function Profile() {
  const { user, rafraichir, deconnexion } = useAuth()
  const { prefs, set } = usePrefs()
  const photo = usePhotoProfil(user)
  const [msgPhoto, setMsgPhoto] = useState('')
  const choisirPhoto = async (e) => {
    const fichier = e.target.files?.[0]
    e.target.value = ''
    if (!fichier) return
    try { await enregistrerPhoto(user, fichier); setMsgPhoto('Photo enregistrée sur cet appareil.') } catch (er) { setMsgPhoto(er.message) }
  }
  const nav = useNavigate()
  const [f, setF] = useState(VIDE)
  const [consents, setConsents] = useState([])
  const [msg, setMsg] = useState('')
  const [erreur, setErreur] = useState('')
  const [supprimer, setSupprimer] = useState(false)
  const [confirmation, setConfirmation] = useState('')

  useEffect(() => {
    api('/patients/me/profile').then((p) => setF({ ...VIDE, ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v ?? ''])) }))
    api('/patients/me/consents').then(setConsents)
  }, [])
  const maj = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const enregistrer = async (e) => {
    e.preventDefault()
    setErreur('')
    setMsg('')
    try {
      await api('/patients/me/profile', { method: 'PUT', json: { ...f, age: f.age === '' ? null : Number(f.age), sexe: f.sexe || null } })
      setMsg('Profil enregistré.')
      rafraichir()
    } catch (er) { setErreur(er.message) }
  }
  const changerConsentement = async (kind, granted) => {
    try { setConsents(await api('/patients/me/consents', { method: 'POST', json: { kind, granted } })) } catch (er) { setErreur(er.message) }
  }
  const supprimerCompte = async () => {
    try {
      await api('/patients/me', { method: 'DELETE', json: { confirmation_email: confirmation } })
      await deconnexion().catch(() => {})
      nav('/', { replace: true })
    } catch (er) { setErreur(er.message); setSupprimer(false) }
  }
  const champ = (id, label, props = {}) => (
    <div className="field"><label htmlFor={id}>{label}</label><input id={id} className="input" value={f[id]} onChange={maj(id)} {...props} /></div>
  )
  const zone = (id, label) => (
    <div className="field"><label htmlFor={id}>{label}</label><textarea id={id} className="input" maxLength={2000} value={f[id]} onChange={maj(id)} /></div>
  )
  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <div className="page-head"><div><h1>Paramètres</h1><p>Profil de santé, affichage, consentements et données · {user?.email}</p></div></div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <form className="card stack" onSubmit={enregistrer} aria-labelledby="infos">
        <div className="card-head"><h2 id="infos"><span className="ico"><Icon name="user" size={20} /></span> Mes informations de santé</h2></div>
        <div className="grid-2">
          {champ('display_name', 'Prénom', { autoComplete: 'given-name' })}
          {champ('age', 'Âge', { type: 'number', min: 0, max: 120, inputMode: 'numeric' })}
          <div className="field">
            <label htmlFor="sexe">Sexe</label>
            <span className="hint" id="sexe-hint">Sert à choisir le bon seuil du QTc (450 ms homme, 460 ms femme).</span>
            <select id="sexe" className="input" value={f.sexe} onChange={maj('sexe')} aria-describedby="sexe-hint">
              <option value="">Non renseigné</option><option value="F">Femme</option><option value="M">Homme</option><option value="autre">Autre</option>
            </select>
          </div>
        </div>
        {zone('antecedents', 'Antécédents')}
        {zone('traitements', 'Traitements en cours')}
        {zone('allergies', 'Allergies')}
        <div className="grid-2">
          {champ('contact_urgence_nom', 'Contact d’urgence : nom')}
          {champ('contact_urgence_tel', 'Contact d’urgence : téléphone', { type: 'tel', autoComplete: 'tel' })}
        </div>
        <p role="status" style={{ color: 'var(--success)', minHeight: '1.5em', margin: 0 }}>{msg}</p>
        <div><button className="btn btn-lg" type="submit">Enregistrer</button></div>
      </form>

      <section className="card stack" aria-labelledby="t-photo">
        <div className="card-head"><h2 id="t-photo"><span className="ico"><Icon name="user" size={20} /></span> Ma photo de profil</h2></div>
        <div className="photo-profil">
          <ProfilAvatar user={user} taille={88} />
          <div className="stack-sm" style={{ flex: 1, minWidth: 220 }}>
            <p className="small muted" style={{ margin: 0 }}>Affichée dans la barre latérale et le menu. Elle reste sur cet appareil : elle n’est jamais envoyée au serveur.</p>
            <div className="row">
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Icon name="upload" size={18} /> {photo ? 'Changer de photo' : 'Choisir une photo'}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={choisirPhoto} />
              </label>
              {photo && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { supprimerPhoto(user); setMsgPhoto('Photo retirée.') }}><Icon name="trash" size={18} /> Retirer</button>}
            </div>
            <p role="status" className="small" style={{ margin: 0, minHeight: '1.4em' }}>{msgPhoto}</p>
          </div>
        </div>
      </section>

      <section className="card stack" aria-labelledby="t-apparence" id="apparence-coria">
        <div className="card-head between">
          <h2 id="t-apparence"><span className="ico ico-solid"><Icon name="sparkle" size={20} /></span> Visage de votre assistante CorIA</h2>
          <CoriaAvatar taille={44} />
        </div>
        <p className="small muted" style={{ margin: 0 }}>Choisissez le visage qui vous accompagne dans l’assistant, l’accueil et le suivi. Ce sont des avatars : derrière chacun, c’est toujours la même IA, et aucun médecin ne répond à sa place.</p>
        <fieldset>
          <legend className="sr-only">Visage de CorIA</legend>
          <div className="choix-visages">
            {AVATARS.map((a) => (
              <label key={a.id} className="choix-visage">
                <input type="radio" name="avatar" value={a.id} checked={Number(prefs.avatar) === a.id} onChange={() => set('avatar', a.id)} />
                <img src={a.mini} alt={`Visage ${a.id} : ${a.description}`} width="192" height="192" loading="lazy" />
                <span>Visage {a.id}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card stack" aria-labelledby="affichage">
        <div className="card-head"><h2 id="affichage"><span className="ico"><Icon name="eye" size={20} /></span> Affichage et confort</h2></div>
        <div className="grid-2">
          <fieldset className="field">
            <legend>Thème</legend>
            <div className="segmented" role="group" aria-label="Thème">
              <button type="button" aria-pressed={prefs.theme === 'light'} onClick={() => set('theme', 'light')}><Icon name="sun" size={18} /> Clair</button>
              <button type="button" aria-pressed={prefs.theme === 'dark'} onClick={() => set('theme', 'dark')}><Icon name="moon" size={18} /> Sombre</button>
            </div>
          </fieldset>
          <fieldset className="field">
            <legend>Taille du texte</legend>
            <div className="segmented" role="group" aria-label="Taille du texte">
              {[['small', 'Petite'], ['normal', 'Normale'], ['large', 'Grande']].map(([k, v]) => (
                <button key={k} type="button" aria-pressed={prefs.text === k} onClick={() => set('text', k)}>{v}</button>
              ))}
            </div>
          </fieldset>
        </div>
        <label className="check">
          <input type="checkbox" checked={prefs.easy} onChange={(e) => set('easy', e.target.checked)} />
          <span><strong>Lecture facile</strong><span className="small muted"> — très grands caractères, contrastes renforcés, sans animation ni 3D.</span></span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.voix} onChange={(e) => set('voix', e.target.checked)} />
          <span><strong>Lire les réponses de CorIA à voix haute</strong></span>
        </label>
        <label className="check">
          <input type="checkbox" checked={prefs.mini} onChange={(e) => set('mini', e.target.checked)} />
          <span><strong>Barre latérale réduite</strong><span className="small muted"> — n’affiche que les icônes (grands écrans).</span></span>
        </label>
        <p className="small muted" style={{ margin: 0 }}>Ces préférences sont enregistrées sur cet appareil.</p>
      </section>

      <section className="card stack" aria-labelledby="consents">
        <div className="card-head"><h2 id="consents"><span className="ico"><Icon name="shieldCheck" size={20} /></span> Mes consentements</h2></div>
        {consents.map((c) => (
          <label key={c.kind} className="check">
            <input type="checkbox" checked={c.granted} disabled={c.kind === 'donnees_sante'} onChange={(e) => changerConsentement(c.kind, e.target.checked)} />
            <span>{c.libelle}{c.kind === 'donnees_sante' && <span className="small muted"> — pour le retirer, supprimez votre compte.</span>}</span>
          </label>
        ))}
      </section>

      <section className="card stack" aria-labelledby="donnees">
        <div className="card-head"><h2 id="donnees"><span className="ico"><Icon name="download" size={20} /></span> Mes données</h2></div>
        <p>Conformément à la loi n° 2004-63 et aux principes du RGPD, vous pouvez récupérer ou effacer toutes vos données.</p>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={() => telecharger('/patients/me/export', 'mes_donnees_coria.json')}><Icon name="download" /> Exporter (JSON)</button>
          <button type="button" className="btn btn-secondary" onClick={() => telecharger('/reports/export.pdf', 'mes_donnees_coria.pdf')}><Icon name="download" /> Exporter (PDF)</button>
          <button type="button" className="btn btn-danger" onClick={() => setSupprimer(true)}><Icon name="trash" /> Supprimer mon compte</button>
        </div>
      </section>

      <ConfirmDialog open={supprimer} titre="Supprimer définitivement votre compte ?" danger confirmer="Supprimer mon compte et mes données"
        confirmDisabled={confirmation.trim().toLowerCase() !== (user?.email ?? '').toLowerCase()}
        onConfirm={supprimerCompte} onCancel={() => { setSupprimer(false); setConfirmation('') }}>
        <p>Toutes vos conversations, vos ECG, vos résultats et votre journal seront effacés. Cette action est définitive. Pensez à exporter vos données avant.</p>
        <div className="field">
          <label htmlFor="conf-email">Pour confirmer, saisissez votre adresse e-mail : {user?.email}</label>
          <input id="conf-email" className="input" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" />
        </div>
      </ConfirmDialog>
    </div>
  )
}
