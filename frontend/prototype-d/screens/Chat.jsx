// Écran 3 : Parler à CorIA (conversation simulée, aucune donnée envoyée).
import { useEffect, useRef, useState } from 'react'
import { useDemo } from '../prefs.jsx'
import { Bouton, Icon } from '../ui.jsx'

const DEPART = [
  { de: 'coria', texte: 'Bonsoir Sara. Je suis là pour vous écouter, prenez votre temps. Qu’est-ce qui vous amène ce soir ?', heure: '21 h 02' },
  { de: 'moi', texte: 'J’ai des palpitations le soir, depuis deux jours.', heure: '21 h 03' },
  { de: 'coria', texte: 'Merci de me le dire, c’est important. Prenons le temps de regarder ça ensemble. Ces palpitations arrivent-elles plutôt au repos, ou pendant un effort ?', heure: '21 h 03' },
]
const REPONSES = [
  'Je comprends. Le café peut accélérer le cœur chez certaines personnes. Combien de temps durent ces épisodes, en général ?',
  'D’accord. Avez-vous ressenti en même temps une douleur dans la poitrine, un malaise ou un essoufflement ?',
  'Merci pour ces précisions. Rien de ce que vous décrivez n’évoque une urgence. Je vous conseille de faire un ECG, si possible pendant un épisode, puis de l’importer ici : je vous l’expliquerai.',
]
const SUGGESTIONS = [['Plutôt au repos', 'Plutôt au repos, souvent après un café.'], ['Pendant un effort', 'Plutôt pendant un effort.'], ['Je ne sais pas', 'Je ne sais pas vraiment.']]

function Avatar() {
  return (
    <span className="coria-avatar" aria-hidden="true">
      <svg viewBox="0 0 32 32"><path d="M16 27C8.5 21.6 3 17 3 11.2 3 7.2 6.1 4 10 4c2.5 0 4.6 1.3 6 3.4C17.4 5.3 19.5 4 22 4c3.9 0 7 3.2 7 7.2 0 5.8-5.5 10.4-13 15.8Z" fill="var(--accent)" /></svg>
    </span>
  )
}

export default function Chat() {
  const { etat } = useDemo()
  const [messages, setMessages] = useState(etat === 'vide' ? [] : DEPART)
  const [texte, setTexte] = useState('')
  const [ecrit, setEcrit] = useState(etat === 'chargement')
  const [erreur, setErreur] = useState(etat === 'erreur')
  const [dicte, setDicte] = useState(false)
  const fin = useRef(null)
  const champ = useRef(null)
  const tour = useRef(0)

  useEffect(() => { setMessages(etat === 'vide' ? [] : DEPART); setEcrit(etat === 'chargement'); setErreur(etat === 'erreur') }, [etat])
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [messages, ecrit, erreur])
  useEffect(() => {
    const t = champ.current
    if (t) { t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 200)}px` }
  }, [texte])

  const repondre = () => {
    setEcrit(true)
    setTimeout(() => {
      setEcrit(false)
      setMessages((m) => [...m, { de: 'coria', texte: REPONSES[Math.min(tour.current, REPONSES.length - 1)], heure: 'à l’instant' }])
      tour.current += 1
    }, 1600)
  }
  const envoyer = (t = texte) => {
    if (!t.trim() || ecrit) return
    setMessages((m) => [...m, { de: 'moi', texte: t.trim(), heure: 'à l’instant' }])
    setTexte('')
    setErreur(false)
    repondre()
  }

  return (
    <div className="chat">
      <header className="chat-tete">
        <Avatar />
        <div>
          <h1 className="t-h2" tabIndex={-1}>CorIA</h1>
          <p className="t-small">Médecin cardiologue virtuelle · une IA, pas un humain</p>
        </div>
      </header>
      <p className="chat-limite t-meta"><Icon name="info" className="ic-sm" />CorIA ne pose pas de diagnostic. Douleur dans la poitrine, malaise ou essoufflement : appelez le 190.</p>

      <div className="fil-chat" role="log" aria-live="polite" aria-label="Conversation avec CorIA" tabIndex={0}>
        {messages.length === 0 && (
          <div className="chat-vide">
            <Avatar />
            <h2 className="t-h2">Bonjour Sara, je vous écoute.</h2>
            <p className="t-body">Décrivez ce que vous ressentez, avec vos mots. Je vous poserai quelques questions, une à la fois, pour vous orienter.</p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`message message-${m.de}`}>
            {m.de === 'coria' && <Avatar />}
            <div className="message-corps">
              <p className="sr-only">{m.de === 'coria' ? 'CorIA a écrit' : 'Vous avez écrit'} :</p>
              <p>{m.texte}</p>
              <span className="t-meta num message-heure">{m.heure}</span>
            </div>
          </div>
        ))}
        {ecrit && (
          <div className="message message-coria">
            <Avatar />
            <div className="message-corps ecrit" role="status"><span className="sr-only">CorIA écrit…</span><i /><i /><i /></div>
          </div>
        )}
        {erreur && (
          <div className="alerte alerte-erreur message-erreur" role="alert">
            <Icon name="alerte" />
            <div><strong>Ma réponse n’a pas pu arriver.</strong><p className="t-small">La connexion a été interrompue. Votre message est bien gardé.</p>
              <Bouton variante="quiet" icone="refresh" onClick={() => { setErreur(false); repondre() }}>Réessayer</Bouton></div>
          </div>
        )}
        <div ref={fin} />
      </div>

      <div className="chat-pied">
      <div className="suggestions" role="group" aria-label="Réponses suggérées">
        {(messages.length === 0
          ? [['J’ai des palpitations', 'J’ai des palpitations depuis quelques jours.'], ['J’ai une question sur mon ECG', 'J’ai une question sur mon ECG.'], ['Je traverse une période de stress', 'Je traverse une période de stress en ce moment.']]
          : SUGGESTIONS).map(([l, t]) => (
          <button key={l} type="button" className="suggestion" onClick={() => envoyer(t)} disabled={ecrit}>{l}</button>
        ))}
      </div>

      <form className="saisie" onSubmit={(e) => { e.preventDefault(); envoyer() }}>
        <label htmlFor="message" className="sr-only">Votre message</label>
        <textarea id="message" ref={champ} rows={1} value={texte} placeholder="Écrivez ce que vous ressentez…"
          onChange={(e) => setTexte(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); envoyer() } }} />
        <div className="saisie-actions">
          <button type="button" className={`btn btn-secondary dicter${dicte ? ' actif' : ''}`} aria-pressed={dicte} onClick={() => setDicte((d) => !d)}>
            <Icon name="mic" /><span>{dicte ? 'J’écoute…' : 'Dicter'}</span>
          </button>
          <button type="submit" className="btn btn-primary envoyer" disabled={!texte.trim() || ecrit}><span>Envoyer</span><Icon name="send" /></button>
        </div>
      </form>
      </div>
    </div>
  )
}
