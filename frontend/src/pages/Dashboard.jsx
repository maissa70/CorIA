import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import LineChart from '../components/LineChart.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api, telecharger } from '../lib/api.js'
import { dateCourte, dateLongue } from '../lib/format.js'

export function ListeChronologie({ evenements }) {
  if (!evenements.length) return <p className="muted">Rien pour l’instant. Commencez par parler à CorIA.</p>
  return (
    <ol className="timeline">
      {evenements.map((e, i) => (
        <li key={i} data-kind={e.issue === 'urgence' || e.urgence ? 'urgence' : e.alerte ? 'prediction-alerte' : e.type}>
          <time dateTime={e.date}>{dateLongue(e.date)}</time>
          {e.lien ? <Link to={e.lien}><strong>{e.titre}</strong></Link> : <strong>{e.titre}</strong>}
          {(e.issue === 'urgence' || e.urgence) && <span className="badge badge-danger" style={{ marginInlineStart: 8 }}>190</span>}
          {e.texte && <p className="small" style={{ margin: 0 }}>{e.texte}</p>}
        </li>
      ))}
    </ol>
  )
}

export default function Dashboard() {
  const { user, setDemande } = useAuth()
  const [d, setD] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => {
    api('/history/dashboard').then((r) => { setD(r); setDemande(r.demande_ecg) }).catch((e) => setErreur(e.message))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const evo = (cle) => (d?.evolution ?? []).map((p) => ({ date: dateCourte(p.date), valeur: p[cle] }))
  return (
    <div className="container page stack">
      <PendingEcgCard />
      <div className="page-head">
        <div><h1>Bonjour{user?.display_name ? ` ${user.display_name}` : ''}</h1><p>Votre suivi cardiaque en un coup d’œil.</p></div>
        <div className="row hide-easy">
          <button type="button" className="btn btn-secondary" onClick={() => telecharger('/reports/consultation.pdf', 'preparer_ma_consultation_coria.pdf').catch((e) => setErreur(e.message))}>
            <Icon name="file" /> Préparer ma consultation (PDF)
          </button>
        </div>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="easy-actions show-easy">
        <Link className="btn" to="/espace/assistant"><Icon name="chat" size={30} /> Parler à CorIA</Link>
        <Link className="btn btn-secondary" to="/espace/ecg/import"><Icon name="upload" size={30} /> Importer mon ECG</Link>
        <Link className="btn btn-secondary" to="/espace/urgence"><Icon name="phone" size={30} /> Ma fiche urgence</Link>
      </div>

      <div className="grid-3 hide-easy">
        <section className="card stack" aria-labelledby="etat">
          <h2 id="etat" style={{ fontSize: 'var(--fs-lg)' }}><Icon name="chat" style={{ display: 'inline', verticalAlign: '-4px' }} /> Dernier état</h2>
          {d?.dernier_etat ? (
            <>
              <p style={{ margin: 0 }}><strong>{d.dernier_etat.titre}</strong></p>
              <p className="small muted" style={{ margin: 0 }}>{dateLongue(d.dernier_etat.date)}</p>
              {d.dernier_etat.session_id && <Link to={`/espace/assistant/${d.dernier_etat.session_id}`}>Revoir la consultation</Link>}
            </>
          ) : <p className="muted">Aucune orientation pour l’instant.</p>}
          <Link className="btn" to="/espace/assistant">Parler à CorIA</Link>
        </section>
        <section className="card stack" aria-labelledby="pred">
          <h2 id="pred" style={{ fontSize: 'var(--fs-lg)' }}><Icon name="pulse" style={{ display: 'inline', verticalAlign: '-4px' }} /> Dernier ECG</h2>
          {d?.derniere_prediction ? (
            <>
              <p style={{ margin: 0 }}>{d.derniere_prediction.texte}</p>
              <p className="small muted" style={{ margin: 0 }}>{dateLongue(d.derniere_prediction.date)}</p>
              <Link to={`/espace/ecg/${d.derniere_prediction.id}`}>Voir le résultat détaillé</Link>
            </>
          ) : <p className="muted">Aucun ECG analysé.</p>}
          <div className="row">
            <Link className="btn btn-secondary" to="/espace/ecg/import">Importer un ECG</Link>
            {(d?.evolution?.length ?? 0) >= 2 && <Link className="btn btn-ghost" to="/espace/ecg/comparer">Comparer</Link>}
          </div>
        </section>
        <section className="card stack" aria-labelledby="sympt">
          <h2 id="sympt" style={{ fontSize: 'var(--fs-lg)' }}><Icon name="book" style={{ display: 'inline', verticalAlign: '-4px' }} /> Journal</h2>
          {d?.symptomes?.length ? (
            <ul style={{ margin: 0 }}>{d.symptomes.map((s) => <li key={s.id}>{dateCourte(s.created_at)} : {s.type} ({s.intensite}/10)</li>)}</ul>
          ) : <p className="muted">Aucun symptôme noté.</p>}
          <Link className="btn btn-secondary" to="/espace/journal">Noter un symptôme</Link>
        </section>
      </div>

      <section className="stack hide-easy" aria-labelledby="evo">
        <h2 id="evo">Évolution de mes mesures</h2>
        <p className="muted small">D’un ECG à l’autre. Mesures approximatives (±20 ms), à discuter avec votre médecin.</p>
        <div className="grid-3">
          <LineChart titre="Fréquence cardiaque" unite="bpm" points={evo('fc_bpm')} reference={[60, 100]} />
          <LineChart titre="QTc (Bazett)" unite="ms" points={evo('qtc_bazett_ms')} reference={[350, 450]} />
          <LineChart titre="Durée QRS" unite="ms" points={evo('qrs_ms')} reference={[80, 120]} />
        </div>
      </section>

      <section className="stack hide-easy" aria-labelledby="chrono">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 id="chrono" style={{ margin: 0 }}>Chronologie récente</h2>
          <Link to="/espace/chronologie">Tout voir</Link>
        </div>
        <ListeChronologie evenements={d?.chronologie ?? []} />
      </section>
    </div>
  )
}
