import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import EcgViewer from '../components/EcgViewer.jsx'
import { api } from '../lib/api.js'
import { dateLongue, NOMS_CLASSES } from '../lib/format.js'

function Colonne({ recordId, records }) {
  const [donnees, setDonnees] = useState(null)
  useEffect(() => {
    if (!recordId) return
    const rec = records.find((r) => String(r.id) === String(recordId))
    Promise.all([api(`/ecg/records/${recordId}/signal`), rec?.prediction_id ? api(`/ecg/predictions/${rec.prediction_id}`) : null])
      .then(([sig, pred]) => setDonnees({ sig, pred, rec }))
      .catch(() => setDonnees(null))
  }, [recordId, records])
  if (!donnees) return <p className="muted">Choisissez un ECG.</p>
  const { sig, pred, rec } = donnees
  return (
    <div className="stack">
      <p style={{ margin: 0 }}><strong>{dateLongue(rec.created_at)}</strong></p>
      <p style={{ margin: 0 }}>{pred ? (pred.positifs.filter((c) => c !== 'NORM').map((c) => NOMS_CLASSES[c]).join(', ') || 'Aucune anomalie majeure repérée') : 'Signal inexploitable'}</p>
      <EcgViewer signal={sig.signal} leads={sig.leads} titre={`ECG du ${dateLongue(rec.created_at)}`} hauteurLigne={44} />
    </div>
  )
}

export default function Compare() {
  const [params, setParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [preds, setPreds] = useState({})
  useEffect(() => {
    api('/ecg/records').then(async (rs) => {
      setRecords(rs)
      const avec = rs.filter((r) => r.prediction_id)
      const out = {}
      await Promise.all(avec.map(async (r) => { out[r.id] = await api(`/ecg/predictions/${r.prediction_id}`) }))
      setPreds(out)
      if (!params.get('a') && rs[0]) params.set('a', rs[0].id)
      if (!params.get('b') && rs[1]) params.set('b', rs[1].id)
      setParams(params, { replace: true })
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const a = params.get('a')
  const b = params.get('b')
  const choix = (cle) => (
    <select className="input" value={params.get(cle) ?? ''} aria-label={cle === 'a' ? 'Premier ECG' : 'Second ECG'}
      onChange={(e) => { params.set(cle, e.target.value); setParams(params) }}>
      <option value="">—</option>
      {records.map((r) => <option key={r.id} value={r.id}>{dateLongue(r.created_at)}{r.prediction_id ? '' : ' (inexploitable)'}</option>)}
    </select>
  )
  const lignes = preds[a] && preds[b] ? preds[a].resume.mesures.map((m, i) => [m, preds[b].resume.mesures[i]]) : []
  return (
    <div className="container page stack">
      <div className="page-head"><div><h1>Comparer deux ECG</h1><p>Tracés et mesures côte à côte. Les écarts de quelques millisecondes ne sont pas significatifs (±20 ms).</p></div></div>
      {records.length < 2 && <p className="alert alert-info">Il faut au moins deux ECG importés pour comparer.</p>}
      <div className="grid-2">
        <section className="stack" aria-label="ECG A">{choix('a')}<Colonne recordId={a} records={records} /></section>
        <section className="stack" aria-label="ECG B">{choix('b')}<Colonne recordId={b} records={records} /></section>
      </div>
      {lignes.length > 0 && (
        <div className="card table-wrap">
          <table className="table">
            <caption style={{ textAlign: 'start', fontWeight: 700, paddingBottom: 8 }}>Mesures comparées</caption>
            <thead><tr><th scope="col">Mesure</th><th scope="col">ECG A</th><th scope="col">ECG B</th><th scope="col">Écart</th></tr></thead>
            <tbody>
              {lignes.map(([m1, m2]) => (
                <tr key={m1.cle}>
                  <th scope="row">{m1.nom}</th>
                  <td>{m1.valeur_texte} {m1.valeur != null ? m1.unite : ''}</td>
                  <td>{m2.valeur_texte} {m2.valeur != null ? m2.unite : ''}</td>
                  <td>{m1.valeur != null && m2.valeur != null ? `${m2.valeur - m1.valeur > 0 ? '+' : ''}${Math.round((m2.valeur - m1.valeur) * 10) / 10}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
