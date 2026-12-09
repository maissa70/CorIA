import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { api } from '../lib/api.js'
import { dateLongue, NOMS_CLASSES } from '../lib/format.js'

export const QUALITE = { ok: 'Bonne qualité', 'à vérifier': 'Qualité à vérifier', inexploitable: 'Inexploitable' }

export function resumeRecord(r) {
  if (!r.prediction_id) return 'Signal inexploitable : examen à refaire'
  const anomalies = (r.positifs ?? []).filter((c) => c !== 'NORM')
  return anomalies.length ? `À vérifier avec un médecin : ${anomalies.map((c) => NOMS_CLASSES[c] ?? c).join(', ')}` : 'Aucune anomalie majeure repérée'
}

export default function EcgHub() {
  const [records, setRecords] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => { api('/ecg/records').then(setRecords).catch((e) => setErreur(e.message)) }, [])
  const analyses = (records ?? []).filter((r) => r.prediction_id)
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Analyse ECG</h1>
          <p>Vos ECG 12 dérivations, leurs résultats expliqués et leur comparaison.</p>
        </div>
        <div className="row">
          {analyses.length >= 2 && <Link className="btn btn-secondary" to="/espace/ecg/comparer"><Icon name="compare" /> Comparer deux ECG</Link>}
          <Link className="btn btn-lg" to="/espace/ecg/import"><Icon name="upload" /> Importer un ECG</Link>
        </div>
      </div>
      <PendingEcgCard compact />
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="stat-row">
        <div className="card stat reveal"><span className="n"><Icon name="file" size={18} /> ECG importés</span><span className="v">{records ? records.length : '–'}</span></div>
        <div className="card stat reveal" style={{ '--d': 1 }}><span className="n"><Icon name="chart" size={18} /> ECG analysés</span><span className="v">{records ? analyses.length : '–'}</span></div>
        <div className="card stat reveal" style={{ '--d': 2 }}><span className="n"><Icon name="clock" size={18} /> Dernier import</span><span className="v" style={{ fontSize: 'var(--fs-lg)' }}>{records?.[0] ? dateLongue(records[0].created_at) : '–'}</span></div>
      </div>

      <div className="ecg-hub">
        <section className="card reveal" aria-labelledby="t-liste">
          <div className="card-head"><h2 id="t-liste"><span className="ico"><Icon name="pulse" size={20} /></span> Mes examens</h2></div>
          {records == null ? (
            <div className="stack-sm" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}</div>
          ) : records.length === 0 ? (
            <div className="empty">
              <span className="ico"><Icon name="upload" size={28} /></span>
              <strong>Aucun ECG pour l’instant</strong>
              <span>Demandez le fichier numérique de votre ECG au centre d’examen, puis importez-le ici.</span>
              <Link className="btn" to="/espace/ecg/import">Importer mon premier ECG</Link>
            </div>
          ) : (
            <ul className="rec-list">
              {records.map((r) => {
                const contenu = (
                  <>
                    <span className="ico" aria-hidden="true"><Icon name={r.prediction_id ? 'pulse' : 'alert'} size={20} /></span>
                    <span className="txt">
                      <strong>ECG du {dateLongue(r.created_at)}</strong>
                      <span>{resumeRecord(r)}</span>
                    </span>
                    <span className={`badge ${r.qc_statut === 'ok' ? 'badge-success' : 'badge-warning'}`}>{QUALITE[r.qc_statut] ?? r.qc_statut}</span>
                    {r.prediction_id && <Icon name="chevron" size={18} />}
                  </>
                )
                return <li key={r.id}>{r.prediction_id ? <Link className="rec-item" to={`/espace/ecg/${r.prediction_id}`}>{contenu}</Link> : <div className="rec-item">{contenu}</div>}</li>
              })}
            </ul>
          )}
        </section>

        <aside className="stack">
          <section className="card reveal" style={{ '--d': 1 }} aria-labelledby="t-comment">
            <div className="card-head"><h2 id="t-comment"><span className="ico ico-solid"><Icon name="layers" size={20} /></span> Comment se passe l’analyse</h2></div>
            <ol className="pipeline">
              {['Contrôle de la qualité du signal', 'Préparation : 12 dérivations, 100 Hz', 'Classification par un modèle (ResNet1D ou Transformer)', 'Calcul des mesures : FC, PR, QRS, QTc, axe', 'Carte des zones qui ont influencé le modèle', 'Résumé en langage simple, PDF pour votre médecin'].map((e, i) => (
                <li key={e} data-etat="fait"><span className="dot" aria-hidden="true">{i + 1}</span>{e}</li>
              ))}
            </ol>
          </section>
          <div className="alert alert-info reveal" style={{ '--d': 2 }}><Icon name="info" /><p>Le modèle reconnaît 5 grandes catégories. Un résultat est une indication, à discuter avec votre médecin. Un résultat normal ne permet pas d’exclure un problème.</p></div>
        </aside>
      </div>
    </div>
  )
}
