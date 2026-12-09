import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { api } from '../lib/api.js'
import { ListeChronologie } from './Dashboard.jsx'

const FILTRES = { tout: 'Tout', conversation: 'Conversations', orientation: 'Orientations', demande_ecg: 'Demandes d’ECG', prediction: 'Résultats ECG', symptome: 'Symptômes' }

export default function Timeline() {
  const [ev, setEv] = useState(null)
  const [filtre, setFiltre] = useState('tout')
  const [erreur, setErreur] = useState('')
  useEffect(() => { api('/history/timeline').then(setEv).catch((e) => setErreur(e.message)) }, [])
  const liste = (ev ?? []).filter((e) => filtre === 'tout' || e.type === filtre || (filtre === 'prediction' && e.type === 'ecg_inexploitable'))
  return (
    <div className="stack">
      <div className="page-head">
        <div><h1>Historique</h1><p>Consultations, orientations, ECG, résultats et symptômes, du plus récent au plus ancien.</p></div>
        <Link className="btn btn-secondary" to="/espace/suivi"><Icon name="calendar" /> Mon suivi</Link>
      </div>
      <section className="card" aria-labelledby="t-hist">
        <div className="card-head between">
          <h2 id="t-hist"><span className="ico"><Icon name="history" size={20} /></span> Ma chronologie</h2>
          <span className="small muted">{ev ? `${liste.length} événement${liste.length > 1 ? 's' : ''}` : ''}</span>
        </div>
        <div className="chips" role="group" aria-label="Filtrer" style={{ marginBottom: 'var(--space-4)' }}>
          {Object.entries(FILTRES).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={filtre === k} onClick={() => setFiltre(k)}>{v}</button>)}
        </div>
        {erreur && <p className="error-text" role="alert">{erreur}</p>}
        {ev ? <ListeChronologie evenements={liste} /> : (
          <div className="stack-sm" role="status"><span className="sr-only">Chargement…</span>{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 56 }} />)}</div>
        )}
      </section>
    </div>
  )
}
