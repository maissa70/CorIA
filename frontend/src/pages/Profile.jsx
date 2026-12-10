import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import Icon from '../components/Icon.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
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
  const [etat, setEtat] = useState('pret') // pret | modifie | envoi | ok | erreur
  const [erreur, setErreur] = useState('')
  const [supprimer, setSupprimer] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const charge = useRef(false)

  useEffect(() => {
    api('/patients/me/profile').then((pr) => {
      setF({ ...VIDE, ...Object.fromEntries(Object.entries(pr).map(([k, v]) => [k, v ?? ''])) })
      charge.current = true
    })
    api('/patients/me/consents').then(setConsents)
  }, [])

  // Enregistrement automatique : 800 ms après la dernière modification
  useEffect(() => {
    if (etat !== 'modifie') return undefined
    const minuterie = setTimeout(async () => {
      setEtat('envoi')
      setErreur('')
      try {
        await api('/patients/me/profile', { method: 'PUT', json: { ...f, age: f.age === '' ? null : Number(f.age), sexe: f.sexe || null } })
        setEtat('ok')
        rafraichir()
      } catch (er) { setErreur(er.message); setEtat('erreur') }
    }, 800)
    return () => clearTimeout(minuterie)
  }, [f, etat]) // eslint-disable-line react-hooks/exhaustive-deps
  const maj = (k) => (e) => { if (!charge.current) return; setF({ ...f, [k]: e.target.value }); setEtat('modifie') }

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
  const zone = (id, label, lignes = 2) => (
    <div className="field"><label htmlFor={id}>{label}</label><textarea id={id} className="input" rows={lignes} maxLength={2000} value={f[id]} onChange={maj(id)} /></div>
  )
  const STATUT = { pret: '✓ Enregistré automatiquement', ok: '✓ Enregistré automatiquement', modifie: 'Modifications en cours…', envoi: 'Enregistrement…', erreur: 'Non enregistré : voir le message' }
  const reglage = (cle, titre, aide, props = {}) => (
    <label className="reglage">
      <span><strong>{titre}</strong>{aide && <><br /><span className="aide">{aide}</span></>}</span>
      <input type="checkbox" checked={!!props.checked} onChange={props.onChange} />
    </label>
  )

  return (
    <div className="stack parametres3">
      <div className="page-head">
        <div><h1>Paramètres</h1><p>Profil de santé, assistante, affichage et données · {user?.email}</p></div>
        <span className={`pastille ${etat === 'erreur' ? 'alerte' : 'ok'}`} role="status">{STATUT[etat]}</span>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <nav className="ancres" aria-label="Sections des paramètres">
        <a href="#sante">Ma santé</a>
        <a href="#apparence-coria">Mon assistante</a>
        <a href="#section-affichage">Affichage</a>
        <a href="#section-donnees">Consentements et données</a>
      </nav>

      <div className="parametres3-grille">
        <div className="parametres3-col">
          <section className="card" id="sante" aria-labelledby="infos">
            <h2 id="infos">Ma santé</h2>
            <div className="grille-3">
              {champ('display_name', 'Prénom', { autoComplete: 'given-name' })}
              {champ('age', 'Âge', { type: 'number', min: 0, max: 120, inputMode: 'numeric' })}
              <div className="field">
                <label htmlFor="sexe">Sexe</label>
                <select id="sexe" className="input" value={f.sexe} onChange={maj('sexe')} aria-describedby="sexe-hint">
                  <option value="">Non renseigné</option><option value="F">Femme</option><option value="M">Homme</option><option value="autre">Autre</option>
                </select>
              </div>
            </div>
            <span className="hint" id="sexe-hint">Le sexe sert à choisir le bon repère de QTc (460 ms femme, 450 ms homme).</span>
            {zone('antecedents', 'Antécédents')}
            <div className="grille-2">
              {zone('traitements', 'Traitements', 1)}
              {zone('allergies', 'Allergies', 1)}
            </div>
            <div className="grille-2">
              {champ('contact_urgence_nom', 'Contact d’urgence')}
              {champ('contact_urgence_tel', 'Téléphone', { type: 'tel', autoComplete: 'tel', inputMode: 'tel' })}
            </div>
          </section>

          <section className="card" aria-labelledby="t-photo">
            <h2 id="t-photo">Ma photo de profil</h2>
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
        </div>

        <div className="parametres3-col">
          <section className="card" aria-labelledby="t-apparence" id="apparence-coria">
            <h2 id="t-apparence">Visage de mon assistante</h2>
            <p className="small muted" style={{ margin: 0 }}>Ce sont des avatars : derrière chacun, c’est la même IA, jamais un médecin.</p>
            <fieldset className="visages-ronds">
              <legend className="sr-only">Visage de CorIA</legend>
              {AVATARS.map((a) => (
                <label key={a.id} className="visage-rond" title={`Visage ${a.id}`}>
                  <input type="radio" name="avatar" value={a.id} checked={Number(prefs.avatar) === a.id} onChange={() => set('avatar', a.id)} />
                  <img src={a.mini} alt={`Visage ${a.id} : ${a.description}`} width="96" height="96" loading="lazy" />
                </label>
              ))}
            </fieldset>
          </section>

          <section className="card" aria-labelledby="affichage" id="section-affichage">
            <h2 id="affichage">Affichage et confort</h2>
            <div className="reglages-liste">
              {reglage('easy', 'Lecture facile', 'Très grands caractères, sans animation ni 3D', { checked: prefs.easy, onChange: (e) => set('easy', e.target.checked) })}
              {reglage('theme', 'Mode sombre', null, { checked: prefs.theme === 'dark', onChange: (e) => set('theme', e.target.checked ? 'dark' : 'light') })}
              {reglage('voix', 'Lire les réponses à voix haute', null, { checked: prefs.voix, onChange: (e) => set('voix', e.target.checked) })}
              {reglage('vues3d', 'Cœur et vues en 3D', 'Désactivé d’office sur les appareils lents', { checked: prefs.vues3d !== false, onChange: (e) => set('vues3d', e.target.checked) })}
              {reglage('mini', 'Barre latérale réduite', 'N’affiche que les icônes (grands écrans)', { checked: prefs.mini, onChange: (e) => set('mini', e.target.checked) })}
              <div className="reglage">
                <span><strong id="t-taille">Taille du texte</strong></span>
                <div className="segmented" role="group" aria-labelledby="t-taille">
                  {[['small', 'Petite'], ['normal', 'Normale'], ['large', 'Grande']].map(([k, v]) => (
                    <button key={k} type="button" aria-pressed={prefs.text === k} onClick={() => set('text', k)}>{v}</button>
                  ))}
                </div>
              </div>
            </div>
            <p className="small muted" style={{ margin: 0 }}>Ces préférences sont enregistrées sur cet appareil.</p>
          </section>

          <section className="card" aria-labelledby="donnees" id="section-donnees">
            <h2 id="donnees">Consentements et données</h2>
            {consents.map((c) => (
              <label key={c.kind} className="check">
                <input type="checkbox" checked={c.granted} disabled={c.kind === 'donnees_sante'} onChange={(e) => changerConsentement(c.kind, e.target.checked)} />
                <span>{c.libelle}{c.kind === 'donnees_sante' && <span className="small muted"> — pour le retirer, supprimez votre compte.</span>}</span>
              </label>
            ))}
            <p className="small muted" style={{ margin: 0 }}>Loi n° 2004-63 et principes du RGPD : vous pouvez récupérer ou effacer vos données.</p>
            <div className="row">
              <button type="button" className="btn btn-secondary" onClick={() => telecharger('/reports/export.pdf', 'mes_donnees_coria.pdf')}><Icon name="download" /> Exporter (PDF)</button>
              <button type="button" className="btn btn-secondary" onClick={() => telecharger('/patients/me/export', 'mes_donnees_coria.json')}><Icon name="download" /> Exporter (JSON)</button>
              <button type="button" className="btn btn-danger-doux" onClick={() => setSupprimer(true)}><Icon name="trash" /> Supprimer mon compte</button>
            </div>
          </section>
        </div>
      </div>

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
