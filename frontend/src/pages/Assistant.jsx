import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import CoriaAvatar from '../components/CoriaAvatar.jsx'
import Icon from '../components/Icon.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import UrgenceOverlay from '../components/UrgenceOverlay.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api } from '../lib/api.js'
import { dateCourte, ISSUES } from '../lib/format.js'
import { arreterLecture, ecouter, lire, reconnaissanceDisponible, syntheseDisponible } from '../lib/speech.js'
import { suggestionsFor } from '../lib/suggestions.js'

const THEMES = {
  motif: 'Motif', debut_duree: 'Début et durée', circonstances: 'Circonstances', intensite: 'Intensité',
  symptomes_associes: 'Symptômes associés', antecedents: 'Antécédents', traitements: 'Traitements',
}
const MESSAGE_190_DEBUT = 'Vos symptômes peuvent signaler une urgence'

function Synthese({ issue, onExpliquer }) {
  if (!issue) return null
  const conseils = {
    ecg_conseille: ['Faites un ECG 12 dérivations, si possible pendant un épisode.',
      'Demandez le fichier numérique (CSV, WFDB ou NPY) au centre d’examen.',
      'Importez-le dans CorIA : votre demande reste en attente jusque-là.'],
    benin: ['Rien ne justifie d’examen pour l’instant.',
      'Notez vos symptômes dans le journal s’ils reviennent.',
      'Consultez votre médecin si quelque chose change.'],
    urgence: ['Appelez le 190 immédiatement.', 'Ne restez pas seul(e).', 'N’attendez pas l’analyse d’un ECG.'],
  }[issue]
  return (
    <section className={`card ${issue === 'urgence' ? 'alert-danger' : 'pending-card'}`} style={{ boxShadow: 'none' }} aria-labelledby="synthese" data-testid="synthese">
      <h3 id="synthese" style={{ margin: '0 0 var(--space-2)', display: 'flex', gap: 10, alignItems: 'center' }}>
        <Icon name={issue === 'urgence' ? 'alert' : 'stethoscope'} /> Synthèse de l’orientation
      </h3>
      <p style={{ margin: '0 0 var(--space-2)' }}><strong>{ISSUES[issue]}</strong></p>
      <ul style={{ margin: '0 0 var(--space-3)' }}>{conseils.map((c) => <li key={c}>{c}</li>)}</ul>
      <div className="row">
        {issue === 'ecg_conseille' && <Link className="btn" to="/espace/ecg/import"><Icon name="upload" /> Importer mon ECG</Link>}
        {issue === 'urgence' && <a className="btn btn-danger" href="tel:190"><Icon name="phone" /> Appeler le 190</a>}
        {issue === 'benin' && <Link className="btn btn-secondary" to="/espace/journal">Ouvrir mon journal</Link>}
        {onExpliquer && <button type="button" className="btn btn-ghost" onClick={onExpliquer}>Explique-moi mon résultat</button>}
      </div>
    </section>
  )
}

export default function Assistant() {
  const { id } = useParams()
  const nav = useNavigate()
  const loc = useLocation()
  const { setDemande } = useAuth()
  const { prefs, toggle } = usePrefs()
  const [sessions, setSessions] = useState([])
  const [session, setSession] = useState(null)
  const [texte, setTexte] = useState('')
  const [attente, setAttente] = useState(false)
  const [erreur, setErreur] = useState('')
  const [urgence, setUrgence] = useState(null)
  const [issue, setIssue] = useState(null)
  const [aSupprimer, setASupprimer] = useState(null)
  const [aUnResultat, setAUnResultat] = useState(false)
  const [ecoute, setEcoute] = useState(null)
  const journal = useRef(null)
  const champ = useRef(null)
  const creation = useRef(null)
  const etatInitial = useRef(loc.state ?? null)
  const questionInitiale = useRef(loc.state?.question ?? (loc.state?.expliquer ? { expliquer: true } : null))

  const charger = useCallback(async () => {
    const liste = await api('/chat/sessions')
    setSessions(liste)
    if (id) {
      setSession(await api(`/chat/sessions/${id}`))
    } else if (liste.length) {
      nav(`/espace/assistant/${liste[0].id}`, { replace: true, state: etatInitial.current })
    } else {
      // une seule création même si l'effet s'exécute deux fois (StrictMode)
      creation.current ??= api('/chat/sessions', { method: 'POST' })
      const s = await creation.current
      nav(`/espace/assistant/${s.id}`, { replace: true, state: etatInitial.current })
    }
  }, [id, nav])

  useEffect(() => {
    setIssue(null)
    charger().catch((e) => setErreur(e.message))
    api('/ecg/records').then((r) => setAUnResultat(r.some((x) => x.prediction_id))).catch(() => {})
  }, [charger])

  useEffect(() => {
    journal.current?.scrollTo({ top: journal.current.scrollHeight, behavior: 'smooth' })
  }, [session?.messages?.length, attente])

  const messages = session?.messages ?? []
  const dernier = messages.at(-1)
  const suggestions = dernier?.role === 'assistant' && !attente ? suggestionsFor(dernier.content) : []

  const envoyer = async (contenu, chemin = 'messages') => {
    const msg = (contenu ?? texte).trim()
    if (chemin === 'messages' && !msg) return
    setErreur('')
    setAttente(true)
    setTexte('')
    const local = { id: `tmp${Date.now()}`, role: 'user', content: chemin === 'messages' ? msg : 'Explique-moi mon résultat', sources: [] }
    setSession((s) => ({ ...s, messages: [...s.messages, local] }))
    try {
      const r = await api(`/chat/sessions/${session.id}/${chemin}`, chemin === 'messages' ? { method: 'POST', json: { message: msg } } : { method: 'POST' })
      // L'urgence passe avant tout : affichée dès la réponse, avant le rechargement de la conversation.
      if (r.alerte?.niveau === 'urgence' && r.issue === 'urgence') setUrgence(r.alerte.message)
      setSession(await api(`/chat/sessions/${session.id}`))
      // la demande vient d'être expliquée dans la conversation : pas de rappel avant la prochaine connexion
      if (r.demande_ecg) sessionStorage.setItem(`coria.rappel.${r.demande_ecg.id}`, '1')
      setDemande(r.demande_ecg)
      if (r.issue) setIssue(r.issue)
      if (prefs.voix) lire(r.reponse)
      api('/chat/sessions').then(setSessions).catch(() => {})
    } catch (e) {
      setErreur(e.message)
      setSession((s) => ({ ...s, messages: s.messages.filter((m) => m.id !== local.id) }))
      if (chemin === 'messages') setTexte(msg)
    } finally {
      setAttente(false)
      champ.current?.focus()
    }
  }

  // Question posée depuis l'accueil : envoyée une seule fois, dès que la consultation est prête.
  useEffect(() => {
    if (session && questionInitiale.current && !attente) {
      const q = questionInitiale.current
      questionInitiale.current = null
      nav(loc.pathname, { replace: true, state: null })
      if (q.expliquer) envoyer('', 'explain-result')
      else envoyer(q)
    }
  }, [session]) // eslint-disable-line react-hooks/exhaustive-deps

  const nouvelle = async () => {
    const s = await api('/chat/sessions', { method: 'POST' })
    nav(`/espace/assistant/${s.id}`)
  }
  const supprimer = async () => {
    await api(`/chat/sessions/${aSupprimer}`, { method: 'DELETE' })
    setASupprimer(null)
    if (String(aSupprimer) === String(id)) nav('/espace/assistant')
    else setSessions((l) => l.filter((s) => s.id !== aSupprimer))
  }
  const micro = () => {
    if (ecoute) { ecoute(); setEcoute(null); return }
    const base = texte
    const stop = ecouter({
      onTexte: (t) => setTexte(`${base}${base ? ' ' : ''}${t}`),
      onFin: () => setEcoute(null),
      onErreur: (m) => { setErreur(m); setEcoute(null) },
    })
    setEcoute(() => stop)
  }

  const prog = session?.progression
  // Le thème en cours est le premier non abordé (affiché en surbrillance, comme dans la maquette)
  const enCours = prog ? Object.keys(THEMES).find((k) => !prog.themes_abordes.includes(k)) : null
  return (
    <div className="assistant3">
      {urgence && <UrgenceOverlay message={urgence} onFermer={() => setUrgence(null)} />}
      <div className="stack assistant3-principal">
        <PendingEcgCard compact />
        {session?.urgence && (
          <div className="alert alert-danger" role="alert">
            <Icon name="alert" />
            <p><strong>Alerte urgence active.</strong> Si ce n’est pas déjà fait, appelez le <a href="tel:190">190</a>.</p>
          </div>
        )}
        <section className="card chat3" aria-label="Conversation">
          <header className="chat3-tete">
            <CoriaAvatar taille={52} etat={attente ? 'ecrit' : 'ecoute'} />
            <div className="chat3-titre">
              <h1>CorIA · consultation d’orientation</h1>
              <p>Assistante virtuelle (IA). Elle vous oriente, elle ne pose pas de diagnostic.</p>
            </div>
            <span className="chat3-statut" role="status"><span className="point" aria-hidden="true" data-actif={attente} />{attente ? 'CorIA écrit…' : 'Disponible'}</span>
            {syntheseDisponible() && (
              <button type="button" className="chat3-rond" aria-pressed={prefs.voix} aria-label="Lecture à voix haute" title="Lecture à voix haute"
                onClick={() => { if (prefs.voix) arreterLecture(); toggle('voix') }}>
                <Icon name="speaker" size={20} />
              </button>
            )}
            <button type="button" className="btn chat3-nouvelle" onClick={nouvelle}><Icon name="plus" size={18} /> Nouvelle consultation</button>
          </header>
          {prog && (
            <div className="chat3-avancement hide-easy">
              <span className="libelle" id="prog-label">Avancement : {prog.themes_abordes.length} / {prog.total} thèmes</span>
              <div className="progress" role="progressbar" aria-labelledby="prog-label" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prog.pourcentage}>
                <span style={{ width: `${prog.pourcentage}%` }} />
              </div>
              <ul className="steps" aria-label="Thèmes">
                {Object.entries(THEMES).map(([k, v]) => (
                  <li key={k} data-done={prog.themes_abordes.includes(k)} data-encours={k === enCours}>
                    {prog.themes_abordes.includes(k) ? '✓ ' : ''}{v}<span className="sr-only">{prog.themes_abordes.includes(k) ? ' (abordé)' : k === enCours ? ' (en cours)' : ' (pas encore abordé)'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="chat-log chat3-log" ref={journal} role="log" aria-live="polite" aria-relevant="additions" aria-label="Messages de la conversation" tabIndex={0} data-testid="chat-log">
            {session && messages.length === 0 && !attente && (
              <div className="empty"><span className="ico"><Icon name="chat" size={28} /></span><strong>Prenons le temps d’en parler</strong><span>Décrivez ce que vous ressentez, avec vos mots.</span></div>
            )}
            {!session && !erreur && <div className="stack-sm" aria-hidden="true"><div className="skeleton" style={{ height: 52, width: '60%' }} /><div className="skeleton" style={{ height: 52, width: '45%', marginLeft: 'auto' }} /></div>}
            {messages.map((m) => (
              <div key={m.id} className={`msg ${m.role === 'user' ? 'msg-user' : ''}`}>
                {m.role !== 'user' && <CoriaAvatar taille={36} className="hide-easy" />}
                <div className={`bubble bubble-${m.role === 'user' ? 'user' : 'assistant'} ${m.content.startsWith(MESSAGE_190_DEBUT) ? 'bubble-urgence' : ''}`}>
                  <span className="sr-only">{m.role === 'user' ? 'Vous : ' : 'CorIA : '}</span>
                  {m.content}
                  {m.sources?.length > 0 && <div className="bubble-meta"><Icon name="book" size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> Source : {m.sources.join(' · ')}</div>}
                </div>
              </div>
            ))}
            {attente && (
              <div className="msg">
                <CoriaAvatar taille={36} etat="ecrit" className="hide-easy" />
                <div className="bubble bubble-assistant" role="status">
                  <span className="typing" aria-hidden="true"><span style={{ '--i': 0 }} /><span style={{ '--i': 1 }} /><span style={{ '--i': 2 }} /></span>
                  <span className="sr-only">CorIA écrit…</span> <span className="small muted">CorIA écrit…</span>
                </div>
              </div>
            )}
            {suggestions.length > 0 && (
              <div className="reponses-rapides">
                <span className="sr-only" id="sugg-aide">Réponses proposées : touchez-en une pour la copier dans le champ, modifiez-la si besoin, puis envoyez.</span>
                <div role="group" aria-describedby="sugg-aide">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => { setTexte(s); champ.current?.focus() }}>{s}</button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="chat3-pied">
            <Synthese issue={issue} onExpliquer={aUnResultat ? () => envoyer('', 'explain-result') : null} />
            {aUnResultat && !issue && (
              <div><button type="button" className="btn btn-secondary btn-sm" onClick={() => envoyer('', 'explain-result')} disabled={attente}><Icon name="sparkle" size={18} /> Explique-moi mon résultat</button></div>
            )}
            {erreur && <p className="error-text" role="alert"><Icon name="alert" size={18} /> {erreur}</p>}
            <form className="composer chat3-saisie" onSubmit={(e) => { e.preventDefault(); envoyer() }}>
              <label htmlFor="message" className="sr-only">Votre message</label>
              <textarea id="message" ref={champ} rows={1} maxLength={1000} value={texte} placeholder="Décrivez ce que vous ressentez…"
                onChange={(e) => setTexte(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoyer() } }} />
              {reconnaissanceDisponible() && (
                <button type="button" className="chat3-micro" aria-pressed={!!ecoute} onClick={micro}
                  aria-label={ecoute ? 'Arrêter la dictée' : 'Dicter mon message'}>
                  <Icon name="mic" size={20} />
                </button>
              )}
              <button type="submit" className="btn" disabled={attente || !texte.trim() || !session}><span className="libelle-envoyer">Envoyer</span> <Icon name="send" size={18} /></button>
            </form>
          </div>
        </section>
      </div>

      <aside className="assistant3-cote" aria-label="Consultations et orientation">
        <section className="card consult3" aria-labelledby="t-consult">
          <h2 id="t-consult">Mes consultations</h2>
          {sessions.length === 0 ? <p className="muted small" style={{ margin: 0 }}>Aucune consultation enregistrée.</p> : (
            <ul className="consult-list">
              {sessions.map((s) => (
                <li key={s.id}>
                  <Link to={`/espace/assistant/${s.id}`} aria-current={String(s.id) === String(id) ? 'page' : undefined}>
                    <span className="t">{s.urgence && <span className="badge badge-danger" style={{ marginInlineEnd: 6 }}>190</span>}{s.title}</span>
                    <span className="d">{dateCourte(s.updated_at)}{String(s.id) === String(id) ? ' · en cours' : ''}</span>
                  </Link>
                  <button type="button" className="btn btn-ghost icon-btn" aria-label={`Supprimer la consultation « ${s.title} »`} onClick={() => setASupprimer(s.id)}>
                    <Icon name="trash" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="oriente3" aria-labelledby="t-oriente">
          <h2 id="t-oriente">Comment CorIA vous oriente</h2>
          <ul>
            <li>Une question à la fois, avec ses sources.</li>
            <li>Trois issues possibles : rien d’inquiétant, un ECG conseillé, ou le 190.</li>
            <li>Les signes d’urgence sont détectés par des règles fixes, avant l’IA.</li>
          </ul>
          <a className="oriente3-190" href="tel:190"><Icon name="phone" size={18} /> Urgence : appeler le 190</a>
        </section>
      </aside>
      <ConfirmDialog open={aSupprimer != null} titre="Supprimer cette consultation ?" danger confirmer="Supprimer définitivement"
        onConfirm={supprimer} onCancel={() => setASupprimer(null)}>
        <p>Les messages de cette consultation seront effacés. Cette action est définitive.</p>
      </ConfirmDialog>
    </div>
  )
}
