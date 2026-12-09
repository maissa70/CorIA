import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import EcgViewer from '../components/EcgViewer.jsx'
import Icon from '../components/Icon.jsx'
import { api } from '../lib/api.js'
import { dateLongue, NOMS_CLASSES } from '../lib/format.js'

const DUREE = 10
const COUL_A = '#2563EB'
const COUL_B = '#0E9FB8'

function useDonnees(recordId, records) {
  const [donnees, setDonnees] = useState(null)
  useEffect(() => {
    if (!recordId) { setDonnees(null); return }
    const rec = records.find((r) => String(r.id) === String(recordId))
    Promise.all([api(`/ecg/records/${recordId}/signal`), rec?.prediction_id ? api(`/ecg/predictions/${rec.prediction_id}`) : null])
      .then(([sig, pred]) => setDonnees({ sig, pred, rec }))
      .catch(() => setDonnees(null))
  }, [recordId, records])
  return donnees
}

/** Deux tracés superposés sur le même papier ECG, zoom et déplacement synchronisés. */
function Superposition({ a, b }) {
  const leads = a.sig.leads
  const [lead, setLead] = useState(Math.max(0, leads.findIndex((l) => l.toUpperCase() === 'II')))
  const [span, setSpan] = useState(DUREE)
  const [x0, setX0] = useState(0)
  const borner = (d, l) => Math.max(0, Math.min(DUREE - l, d))
  const zoomer = (f) => { const n = Math.max(1, Math.min(DUREE, span * f)); setSpan(n); setX0((x) => borner(x + span / 2 - n / 2, n)) }
  const pts = (sig) => (sig.signal[lead] ?? []).map((v, i) => `${(i / 100).toFixed(2)},${(-Math.max(-2, Math.min(2, v))).toFixed(3)}`).join(' ')
  const pa = useMemo(() => pts(a.sig), [a, lead]) // eslint-disable-line react-hooks/exhaustive-deps
  const pb = useMemo(() => pts(b.sig), [b, lead]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="ecg-viewer">
      <div className="ecg-toolbar" role="toolbar" aria-label="Commandes de la superposition">
        <label className="sr-only" htmlFor="lead-sup">Dérivation superposée</label>
        <select id="lead-sup" className="input" style={{ width: 'auto' }} value={lead} onChange={(e) => setLead(Number(e.target.value))}>
          {leads.map((l, i) => <option key={l} value={i}>Dérivation {l}</option>)}
        </select>
        <span className="sep" aria-hidden="true" />
        <button type="button" className="btn btn-ghost icon-btn" onClick={() => zoomer(0.5)} aria-label="Zoomer les deux tracés"><Icon name="zoomIn" /></button>
        <button type="button" className="btn btn-ghost icon-btn" onClick={() => zoomer(2)} aria-label="Dézoomer les deux tracés"><Icon name="zoomOut" /></button>
        <button type="button" className="btn btn-ghost icon-btn" onClick={() => setX0((x) => borner(x - span / 4, span))} aria-label="Reculer dans le temps" disabled={x0 <= 0}><Icon name="arrowLeft" /></button>
        <button type="button" className="btn btn-ghost icon-btn" onClick={() => setX0((x) => borner(x + span / 4, span))} aria-label="Avancer dans le temps" disabled={x0 + span >= DUREE}><Icon name="arrow" /></button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setSpan(DUREE); setX0(0) }}>Tout voir</button>
        <span className="small muted num" aria-live="polite">{x0.toFixed(1)} s – {(x0 + span).toFixed(1)} s</span>
      </div>
      <div className="ecg-canvas">
        <svg viewBox={`${x0} -2 ${span} 4`} preserveAspectRatio="none" width="100%" height="320" role="img"
          aria-label={`Superposition de la dérivation ${leads[lead]} : ECG A du ${dateLongue(a.rec.created_at)} en bleu, ECG B du ${dateLongue(b.rec.created_at)} en cyan, de ${x0.toFixed(1)} à ${(x0 + span).toFixed(1)} s`}>
          <defs>
            <pattern id="sp-petit" width="0.04" height="0.1" patternUnits="userSpaceOnUse"><path d="M0.04 0H0V0.1" fill="none" stroke="var(--ecg-grid-minor)" vectorEffect="non-scaling-stroke" /></pattern>
            <pattern id="sp-grand" width="0.2" height="0.5" patternUnits="userSpaceOnUse" y="-2"><rect width="0.2" height="0.5" fill="url(#sp-petit)" /><path d="M0.2 0H0V0.5" fill="none" stroke="var(--ecg-grid-major)" vectorEffect="non-scaling-stroke" /></pattern>
          </defs>
          <rect x="0" y="-2" width={DUREE} height="4" fill="url(#sp-grand)" />
          <polyline points={pa} fill="none" stroke={COUL_A} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          <polyline points={pb} fill="none" stroke={COUL_B} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" opacity="0.9" />
        </svg>
      </div>
      <div className="overlay-legend">
        <span><i style={{ background: COUL_A }} />ECG A · {dateLongue(a.rec.created_at)}</span>
        <span><i style={{ background: COUL_B }} />ECG B · {dateLongue(b.rec.created_at)}</span>
        <span className="muted">Les tracés ne sont pas recalés battement par battement : comparez surtout la forme des ondes.</span>
      </div>
    </div>
  )
}

function Colonne({ donnees, lettre }) {
  if (!donnees) return <div className="chart-empty"><p style={{ margin: 0 }}>Choisissez un ECG.</p></div>
  const { sig, pred, rec } = donnees
  return (
    <div className="stack-sm">
      <p style={{ margin: 0 }}><span className="badge badge-info">ECG {lettre}</span> <strong>{dateLongue(rec.created_at)}</strong></p>
      <p style={{ margin: 0 }}>{pred ? (pred.positifs.filter((c) => c !== 'NORM').map((c) => NOMS_CLASSES[c]).join(', ') || 'Aucune anomalie majeure repérée') : 'Signal inexploitable'}</p>
      <EcgViewer signal={sig.signal} leads={sig.leads} titre={`ECG du ${dateLongue(rec.created_at)}`} hauteurLigne={40} compact />
    </div>
  )
}

export default function Compare() {
  const [params, setParams] = useSearchParams()
  const [records, setRecords] = useState([])
  const [charge, setCharge] = useState(false)
  useEffect(() => {
    api('/ecg/records').then((rs) => {
      setRecords(rs)
      setCharge(true)
      if (!params.get('a') && rs[0]) params.set('a', rs[0].id)
      if (!params.get('b') && rs[1]) params.set('b', rs[1].id)
      setParams(params, { replace: true })
    }).catch(() => setCharge(true))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const a = useDonnees(params.get('a'), records)
  const b = useDonnees(params.get('b'), records)
  const choix = (cle) => (
    <select className="input" value={params.get(cle) ?? ''} aria-label={cle === 'a' ? 'Premier ECG (A)' : 'Second ECG (B)'}
      onChange={(e) => { params.set(cle, e.target.value); setParams(params) }}>
      <option value="">—</option>
      {records.map((r) => <option key={r.id} value={r.id}>{dateLongue(r.created_at)}{r.prediction_id ? '' : ' (inexploitable)'}</option>)}
    </select>
  )
  const lignes = a?.pred && b?.pred ? a.pred.resume.mesures.map((m, i) => [m, b.pred.resume.mesures[i]]) : []
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <Link to="/espace/ecg" className="link-arrow small"><Icon name="arrowLeft" size={16} /> Analyse ECG</Link>
          <h1>Comparer deux ECG</h1>
          <p>Tracés superposés et mesures côte à côte. Les écarts de quelques millisecondes ne sont pas significatifs (±20 ms).</p>
        </div>
      </div>
      {charge && records.length < 2 && (
        <div className="card empty"><span className="ico"><Icon name="compare" size={28} /></span><strong>Il faut au moins deux ECG importés pour comparer</strong><Link className="btn" to="/espace/ecg/import">Importer un ECG</Link></div>
      )}
      <div className="grid-2">
        <section className="card" aria-label="Choix de l’ECG A"><label className="label small">ECG A</label>{choix('a')}</section>
        <section className="card" aria-label="Choix de l’ECG B"><label className="label small">ECG B</label>{choix('b')}</section>
      </div>
      {a && b && (
        <section className="card reveal" aria-labelledby="t-sup">
          <div className="card-head"><h2 id="t-sup"><span className="ico ico-solid"><Icon name="layers" size={20} /></span> Courbes superposées</h2></div>
          <Superposition a={a} b={b} />
        </section>
      )}
      {lignes.length > 0 && (
        <section className="card table-wrap reveal" aria-labelledby="t-ecarts">
          <div className="card-head"><h2 id="t-ecarts"><span className="ico"><Icon name="ruler" size={20} /></span> Mesures comparées</h2></div>
          <table className="table">
            <caption className="sr-only">Mesures de l’ECG A et de l’ECG B, avec l’écart</caption>
            <thead><tr><th scope="col">Mesure</th><th scope="col">ECG A</th><th scope="col">ECG B</th><th scope="col">Écart (B − A)</th></tr></thead>
            <tbody>
              {lignes.map(([m1, m2]) => {
                const ecart = m1.valeur != null && m2.valeur != null ? Math.round((m2.valeur - m1.valeur) * 10) / 10 : null
                return (
                  <tr key={m1.cle}>
                    <th scope="row">{m1.nom}</th>
                    <td>{m1.valeur_texte} {m1.valeur != null ? m1.unite : ''}</td>
                    <td>{m2.valeur_texte} {m2.valeur != null ? m2.unite : ''}</td>
                    <td>{ecart == null ? '—' : <span className={`badge ${ecart === 0 ? '' : 'badge-info'}`}>{ecart > 0 ? '+' : ''}{ecart}</span>}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
      <div className="grid-2">
        <section className="card" aria-label="Tracé de l’ECG A"><Colonne donnees={a} lettre="A" /></section>
        <section className="card" aria-label="Tracé de l’ECG B"><Colonne donnees={b} lettre="B" /></section>
      </div>
    </div>
  )
}
