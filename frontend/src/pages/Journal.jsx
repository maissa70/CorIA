import { useEffect, useState } from 'react'
import ConfirmDialog from '../components/ConfirmDialog.jsx'
import Icon from '../components/Icon.jsx'
import { api } from '../lib/api.js'
import { dateLongue } from '../lib/format.js'

const TYPES = ['Palpitations', 'Essoufflement léger', 'Fatigue', 'Vertige', 'Gêne thoracique légère', 'Autre']
const CONTEXTES = { effort: 'Effort', repos: 'Repos', stress: 'Stress', cafe: 'Café', nuit: 'Nuit', apres_repas: 'Après un repas' }

export default function Journal() {
  const [liste, setListe] = useState([])
  const [f, setF] = useState({ type: 'Palpitations', intensite: 5, contexte: [], note: '' })
  const [msg, setMsg] = useState('')
  const [erreur, setErreur] = useState('')
  const [aSupprimer, setASupprimer] = useState(null)
  const charger = () => api('/history/symptoms').then(setListe).catch((e) => setErreur(e.message))
  useEffect(() => { charger() }, [])

  const ajouter = async (e) => {
    e.preventDefault()
    setErreur('')
    try {
      await api('/history/symptoms', { method: 'POST', json: f })
      setMsg('Symptôme enregistré dans votre journal.')
      setF({ ...f, note: '', contexte: [] })
      charger()
    } catch (er) { setErreur(er.message) }
  }
  const basculer = (c) => setF({ ...f, contexte: f.contexte.includes(c) ? f.contexte.filter((x) => x !== c) : [...f.contexte, c] })

  return (
    <div className="stack" style={{ maxWidth: 980 }}>
      <div className="page-head"><div><h1>Journal des symptômes</h1><p>Notez rapidement ce que vous ressentez : cela alimente votre chronologie et la fiche pour votre médecin.</p></div></div>
      <div className="alert alert-danger"><Icon name="alert" /><p>Douleur dans la poitrine, malaise ou essoufflement important : n’écrivez pas, <a href="tel:190"><strong>appelez le 190</strong></a>.</p></div>
      <form className="card stack" onSubmit={ajouter} aria-labelledby="nouveau">
        <div className="card-head"><h2 id="nouveau"><span className="ico"><Icon name="plus" size={20} /></span> Nouveau symptôme</h2></div>
        <fieldset>
          <legend>Type</legend>
          <div className="chips">{TYPES.map((t) => <button key={t} type="button" className="chip" aria-pressed={f.type === t} onClick={() => setF({ ...f, type: t })}>{t}</button>)}</div>
        </fieldset>
        <div className="field">
          <label htmlFor="intensite">Intensité : <strong>{f.intensite} / 10</strong></label>
          <input id="intensite" type="range" min={1} max={10} value={f.intensite} onChange={(e) => setF({ ...f, intensite: Number(e.target.value) })}
            aria-valuetext={`${f.intensite} sur 10`} style={{ minHeight: 'var(--target)', accentColor: 'var(--primary)' }} />
          <div className="row small muted" style={{ justifyContent: 'space-between' }}><span>1 : très léger</span><span>10 : très fort</span></div>
        </div>
        <fieldset>
          <legend>Contexte (plusieurs choix possibles)</legend>
          <div className="chips">{Object.entries(CONTEXTES).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={f.contexte.includes(k)} onClick={() => basculer(k)}>{f.contexte.includes(k) ? '✓ ' : ''}{v}</button>)}</div>
        </fieldset>
        <div className="field">
          <label htmlFor="note">Note (facultatif)</label>
          <textarea id="note" className="input" maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
        </div>
        {erreur && <p className="error-text" role="alert">{erreur}</p>}
        <p role="status" className="small" style={{ color: 'var(--success)', minHeight: '1.5em', margin: 0 }}>{msg}</p>
        <div><button type="submit" className="btn btn-lg">Enregistrer</button></div>
      </form>
      <section className="card" aria-labelledby="hist">
        <div className="card-head"><h2 id="hist"><span className="ico"><Icon name="book" size={20} /></span> Mes entrées</h2></div>
        {liste.length === 0 && <div className="empty"><span className="ico"><Icon name="book" size={28} /></span><strong>Aucune entrée</strong><span>Vos symptômes notés apparaîtront ici.</span></div>}
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }} className="stack-sm">
          {liste.map((s) => (
            <li key={s.id} className="rec-item" style={{ justifyContent: 'space-between' }}>
              <span><strong>{s.type}</strong> · {s.intensite}/10 · {s.contexte.map((c) => CONTEXTES[c] ?? c).join(', ') || 'sans contexte'}
                <br /><span className="small muted">{dateLongue(s.created_at)}{s.note ? ` — ${s.note}` : ''}</span></span>
              <button type="button" className="btn btn-ghost icon-btn" aria-label={`Supprimer l’entrée ${s.type} du ${dateLongue(s.created_at)}`} onClick={() => setASupprimer(s.id)}><Icon name="trash" /></button>
            </li>
          ))}
        </ul>
      </section>
      <ConfirmDialog open={aSupprimer != null} titre="Supprimer cette entrée ?" danger confirmer="Supprimer"
        onConfirm={async () => { await api(`/history/symptoms/${aSupprimer}`, { method: 'DELETE' }); setASupprimer(null); charger() }}
        onCancel={() => setASupprimer(null)}><p>Cette entrée sera effacée définitivement.</p></ConfirmDialog>
    </div>
  )
}
