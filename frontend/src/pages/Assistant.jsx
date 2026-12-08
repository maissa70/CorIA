import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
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
    <section className={`card stack ${issue === 'urgence' ? 'pending-card' : 'card-accent'}`} aria-labelledby="synthese" data-testid="synthese">
      <h3 id="synthese" style={{ margin: 0 }}>Synthèse de l’orientation</h3>
      <p style={{ margin: 0 }}><strong>{ISSUES[issue]}</strong></p>
      <ul style={{ margin: 0 }}>{conseils.map((c) => <li key={c}>{c}</li>)}</ul>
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

  const charger = useCallback(async () => {
    const liste = await api('/chat/sessions')
    setSessions(liste)
    if (id) {
      setSession(await api(`/chat/sessions/${id}`))
    } else if (liste.length) {
      nav(`/espace/assistant/${liste[0].id}`, { replace: true })
    } else {
      // une seule création même si l'effet s'exécute deux fois (StrictMode)
      creation.current ??= api('/chat/sessions', { method: 'POST' })
      const s = await creation.current
      nav(`/espace/assistant/${s.id}`, { replace: true })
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
      setSession(await api(`/chat/sessions/${session.id}`))
      // la demande vient d'être expliquée dans la conversation : pas de rappel avant la prochaine connexion
      if (r.demande_ecg) sessionStorage.setItem(`coria.rappel.${r.demande_ecg.id}`, '1')
      setDemande(r.demande_ecg)
      if (r.issue) setIssue(r.issue)
      if (r.alerte?.niveau === 'urgence' && r.issue === 'urgence') setUrgence(r.alerte.message)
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
  return (
    <div className="container page">
      {urgence && <UrgenceOverlay message={urgence} onFermer={() => setUrgence(null)} />}
      <div className="page-head">
        <div>
          <h1>Assistant CorIA</h1>
          <p>Votre cardiologue virtuelle. C’est une IA : elle ne pose pas de diagnostic.</p>
        </div>
        <div className="row">
          {syntheseDisponible() && (
            <button type="button" className="btn btn-ghost" aria-pressed={prefs.voix} onClick={() => { if (prefs.voix) arreterLecture(); toggle('voix') }}>
              <Icon name="speaker" /> Lecture à voix haute
            </button>
          )}
          <button type="button" className="btn" onClick={nouvelle}>Nouvelle consultation</button>
        </div>
      </div>
      <div className="stack">
        <PendingEcgCard compact />
        {session?.urgence && (
          <div className="alert alert-danger" role="alert">
            <Icon name="alert" />
            <p><strong>Alerte urgence active.</strong> Si ce n’est pas déjà fait, appelez le <a href="tel:190">190</a>.</p>
          </div>
        )}
        <div className="chat-layout">
          <aside className="chat-sidebar card stack hide-easy" aria-label="Mes consultations">
            <h2 style={{ fontSize: 'var(--fs-lg)' }}>Mes consultations</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack">
              {sessions.map((s) => (
                <li key={s.id} className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                  <Link to={`/espace/assistant/${s.id}`} aria-current={String(s.id) === String(id) ? 'page' : undefined}
                    style={{ fontWeight: String(s.id) === String(id) ? 700 : 400 }}>
                    {s.urgence && <span className="badge badge-danger" style={{ marginInlineEnd: 6 }}>190</span>}
                    {s.title} <span className="muted small">· {dateCourte(s.updated_at)}</span>
                  </Link>
                  <button type="button" className="btn btn-ghost icon-btn" aria-label={`Supprimer la consultation « ${s.title} »`} onClick={() => setASupprimer(s.id)}>
                    <Icon name="trash" size={18} />
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="card chat-panel" style={{ padding: 0 }} aria-label="Conversation">
            {prog && (
              <div style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--border)' }} className="stack hide-easy">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <span className="label" id="prog-label">Avancement de l’orientation</span>
                  <span className="small muted">{prog.themes_abordes.length} / {prog.total} thèmes abordés</span>
                </div>
                <div className="progress" role="progressbar" aria-labelledby="prog-label" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prog.pourcentage}>
                  <span style={{ width: `${prog.pourcentage}%` }} />
                </div>
                <ul className="steps" aria-label="Thèmes">
                  {Object.entries(THEMES).map(([k, v]) => (
                    <li key={k} data-done={prog.themes_abordes.includes(k)}>
                      {prog.themes_abordes.includes(k) ? '✓ ' : ''}{v}<span className="sr-only">{prog.themes_abordes.includes(k) ? ' (abordé)' : ' (pas encore abordé)'}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="chat-log" ref={journal} role="log" aria-live="polite" aria-relevant="additions" aria-label="Messages de la conversation" tabIndex={0} data-testid="chat-log">
              {messages.map((m) => (
                <div key={m.id} className={`bubble bubble-${m.role === 'user' ? 'user' : 'assistant'} ${m.content.startsWith(MESSAGE_190_DEBUT) ? 'bubble-urgence' : ''}`}>
                  <span className="sr-only">{m.role === 'user' ? 'Vous : ' : 'CorIA : '}</span>
                  {m.content}
                  {m.sources?.length > 0 && <div className="bubble-meta">Sources : {m.sources.join(' · ')}</div>}
                </div>
              ))}
              {attente && (
                <div className="bubble bubble-assistant" role="status">
                  <span className="typing" aria-hidden="true"><span style={{ '--i': 0 }} /><span style={{ '--i': 1 }} /><span style={{ '--i': 2 }} /></span>
                  <span className="sr-only">CorIA écrit…</span> <span className="small muted">CorIA écrit…</span>
                </div>
              )}
            </div>
            <div style={{ padding: '0 var(--space-4) var(--space-3)' }} className="stack">
              <Synthese issue={issue} onExpliquer={aUnResultat ? () => envoyer('', 'explain-result') : null} />
              {aUnResultat && !issue && (
                <div><button type="button" className="btn btn-secondary" onClick={() => envoyer('', 'explain-result')} disabled={attente}>Explique-moi mon résultat</button></div>
              )}
              {suggestions.length > 0 && (
                <div className="stack">
                  <span className="small muted" id="sugg-aide">Propositions : touchez-en une pour la copier, modifiez-la si besoin, puis envoyez.</span>
                  <div className="chips" role="group" aria-describedby="sugg-aide">
                    {suggestions.map((s) => (
                      <button key={s} type="button" className="chip" onClick={() => { setTexte(s); champ.current?.focus() }}>{s}</button>
                    ))}
                  </div>
                </div>
              )}
              {erreur && <p className="error-text" role="alert"><Icon name="alert" size={18} /> {erreur}</p>}
            </div>
            <form className="composer" onSubmit={(e) => { e.preventDefault(); envoyer() }}>
              <label htmlFor="message" className="sr-only">Votre message</label>
              <textarea id="message" ref={champ} className="input" rows={2} maxLength={1000} value={texte} placeholder="Décrivez ce que vous ressentez…"
                onChange={(e) => setTexte(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoyer() } }} />
              {reconnaissanceDisponible() && (
                <button type="button" className="btn btn-ghost icon-btn" aria-pressed={!!ecoute} onClick={micro}
                  aria-label={ecoute ? 'Arrêter la dictée' : 'Dicter mon message'}>
                  <Icon name="mic" />
                </button>
              )}
              <button type="submit" className="btn" disabled={attente || !texte.trim() || !session}>Envoyer</button>
            </form>
          </section>
        </div>
      </div>
      <ConfirmDialog open={aSupprimer != null} titre="Supprimer cette consultation ?" danger confirmer="Supprimer définitivement"
        onConfirm={supprimer} onCancel={() => setASupprimer(null)}>
        <p>Les messages de cette consultation seront effacés. Cette action est définitive.</p>
      </ConfirmDialog>
    </div>
  )
}
