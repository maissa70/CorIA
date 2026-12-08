import { useEffect, useState } from 'react'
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
    <div className="container page stack" style={{ maxWidth: 900 }}>
      <div className="page-head"><div><h1>Ma chronologie</h1><p>Conversations, orientations, ECG, résultats et symptômes, du plus récent au plus ancien.</p></div></div>
      <div className="chips" role="group" aria-label="Filtrer">
        {Object.entries(FILTRES).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={filtre === k} onClick={() => setFiltre(k)}>{v}</button>)}
      </div>
      {erreur && <p className="error-text" role="alert">{erreur}</p>}
      {ev ? <ListeChronologie evenements={liste} /> : <p role="status">Chargement…</p>}
    </div>
  )
}
