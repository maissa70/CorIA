import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DoctorAvatar from '../components/DoctorAvatar.jsx'
import { HeartStage } from '../components/HeroHeart.jsx'
import Icon from '../components/Icon.jsx'
import { TrendChart } from '../components/LineChart.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'
import { dansPeriode, dateCourte, dateLongue, NOMS_CLASSES, PERIODES, quand } from '../lib/format.js'

export function ListeChronologie({ evenements }) {
  if (!evenements.length) return <p className="muted">Rien pour l’instant. Commencez par parler à CorIA.</p>
  return (
    <ol className="timeline">
      {evenements.map((e, i) => (
        <li key={i} style={{ '--i': i }} data-kind={e.issue === 'urgence' || e.urgence ? 'urgence' : e.alerte ? 'prediction-alerte' : e.type}>
          <time dateTime={e.date}>{dateLongue(e.date)}</time>
          {e.lien ? <Link to={e.lien}><strong>{e.titre}</strong></Link> : <strong>{e.titre}</strong>}
          {(e.issue === 'urgence' || e.urgence) && <span className="badge badge-danger" style={{ marginInlineStart: 8 }}>190</span>}
          {e.texte && <p className="small" style={{ margin: 0 }}>{e.texte}</p>}
        </li>
      ))}
    </ol>
  )
}

const ICONES_ACTIVITE = { prediction: 'pulse', ecg_inexploitable: 'pulse', conversation: 'chat', orientation: 'stethoscope', symptome: 'heart', demande_ecg: 'file' }

/** Aperçu animé d'un vrai tracé (dérivation II, 4 premières secondes). */
export function MiniTrace({ valeurs, secondes = 4, fs = 100 }) {
  const d = useMemo(() => {
    if (!valeurs?.length) return null
    const n = Math.min(valeurs.length, secondes * fs)
    const tranche = valeurs.slice(0, n)
    const lo = Math.min(...tranche), hi = Math.max(...tranche)
    const k = 52 / (hi - lo || 1)
    return tranche.map((v, i) => `${i ? 'L' : 'M'}${((i / (n - 1)) * 400).toFixed(1)} ${(58 - (v - lo) * k).toFixed(1)}`).join(' ')
  }, [valeurs, secondes, fs])
  if (!d) return null
  return (
    <svg className="mini-trace" viewBox="0 0 400 64" preserveAspectRatio="none" aria-hidden="true">
      <path className="glow" d={d} vectorEffect="non-scaling-stroke" />
      <path className="sweep" d={d} pathLength="1000" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function Anneau({ valeur, total, libelle }) {
  const r = 52, c = 2 * Math.PI * r
  const part = total ? valeur / total : 0
  return (
    <div className="ring" role="img" aria-label={`${valeur} sur ${total} ${libelle}`}>
      <svg viewBox="0 0 132 132">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#67DDF5" /><stop offset="1" stopColor="#2563EB" /></linearGradient>
        </defs>
        <circle className="track" cx="66" cy="66" r={r} fill="none" strokeWidth="12" />
        <circle className="val" cx="66" cy="66" r={r} fill="none" strokeWidth="12" strokeDasharray={c} strokeDashoffset={c * (1 - part)} />
      </svg>
      <span className="lbl" aria-hidden="true">{valeur}/{total}<small>{libelle}</small></span>
    </div>
  )
}

function ChargementCarte() {
  return <div className="stack-sm" aria-hidden="true"><div className="skeleton" style={{ height: 22, width: '60%' }} /><div className="skeleton" style={{ height: 48 }} /><div className="skeleton" style={{ height: 16, width: '40%' }} /></div>
}

export default function Dashboard() {
  const { user, setDemande, demande } = useAuth()
  const nav = useNavigate()
  const [d, setD] = useState(null)
  const [records, setRecords] = useState(null)
  const [trace, setTrace] = useState(null)
  const [erreur, setErreur] = useState('')
  const [periode, setPeriode] = useState('30j')
  const [question, setQuestion] = useState('')

  useEffect(() => {
    api('/history/dashboard').then((r) => { setD(r); setDemande(r.demande_ecg) }).catch((e) => setErreur(e.message))
    api('/ecg/records').then(setRecords).catch(() => setRecords([]))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const dernierRec = records?.[0] ?? null
  useEffect(() => {
    if (!dernierRec || dernierRec.qc_statut === 'inexploitable') return
    api(`/ecg/records/${dernierRec.id}/signal`).then((s) => {
      const i = Math.max(0, s.leads.findIndex((l) => l.toUpperCase() === 'II'))
      setTrace(s.signal[i])
    }).catch(() => setTrace(null))
  }, [dernierRec?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const evolution = d?.evolution ?? []
  const derniereMesure = evolution.at(-1)
  const fc = derniereMesure?.fc_bpm ?? null
  const pointsFc = dansPeriode(evolution, PERIODES[periode][1]).map((p) => ({ date: dateCourte(p.date), dateLongue: dateLongue(p.date), valeur: p.fc_bpm, lien: `/espace/ecg/${p.prediction_id}` }))
  const analyses = (records ?? []).filter((r) => r.prediction_id).length
  const prenom = user?.display_name ? ` ${user.display_name}` : ''
  const enAttente = demande?.statut === 'en_attente'
  const pred = d?.derniere_prediction
  const anomalies = (pred?.positifs ?? []).filter((c) => c !== 'NORM')

  const etat = enAttente
    ? { titre: 'Un ECG vous a été conseillé', sous: `Demandé le ${dateCourte(demande.created_at)} · en attente d’import`, lien: '/espace/ecg/import' }
    : d?.dernier_etat
      ? { titre: d.dernier_etat.titre, sous: `Dernière orientation · ${quand(d.dernier_etat.date)}`, lien: d.dernier_etat.session_id ? `/espace/assistant/${d.dernier_etat.session_id}` : '/espace/suivi' }
      : { titre: 'Aucune orientation pour l’instant', sous: 'Parlez à CorIA pour faire le point', lien: '/espace/assistant' }

  const poser = (e) => {
    e.preventDefault()
    const q = question.trim()
    nav('/espace/assistant', { state: q ? { question: q } : undefined })
  }

  return (
    <div className="stack">
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="easy-actions show-easy">
        <Link className="btn" to="/espace/assistant"><Icon name="chat" size={30} /> Parler à CorIA</Link>
        <Link className="btn btn-secondary" to="/espace/ecg/import"><Icon name="upload" size={30} /> Importer mon ECG</Link>
        <Link className="btn btn-secondary" to="/espace/urgence"><Icon name="phone" size={30} /> Ma fiche urgence</Link>
      </div>

      {enAttente && <div className="reveal"><PendingEcgCard /></div>}

      <div className="dash">

        <header className="dash-hello reveal">
          <h1>Bonjour{prenom} <span aria-hidden="true">👋</span></h1>
          <p>Prenez soin de votre cœur, CorIA est là pour vous accompagner.</p>
        </header>

        <Link to={etat.lien} className="card card-hover etat-card dash-etat reveal" style={{ '--d': 1 }}>
          <span className="heart-badge" aria-hidden="true"><Icon name="heart" size={28} /></span>
          <span><span className="small muted">Mon état cardiaque</span><strong>{d ? etat.titre : 'Chargement…'}</strong><span className="sub small">{d ? etat.sous : ''}</span></span>
          <span className="go" aria-hidden="true"><Icon name="arrow" size={20} /></span>
        </Link>

        <section className="card dash-ecg reveal" style={{ '--d': 2 }} aria-labelledby="t-ecg">
          <div className="card-head">
            <h2 id="t-ecg"><span className="ico"><Icon name="pulse" size={20} /></span> Mon dernier ECG</h2>
            {dernierRec && <span className="small muted">{quand(dernierRec.created_at)}</span>}
          </div>
          {records == null ? <ChargementCarte /> : !dernierRec ? (
            <div className="empty">
              <span className="ico"><Icon name="upload" size={28} /></span>
              <strong>Aucun ECG importé</strong>
              <span>Importez votre ECG numérique (CSV, WFDB ou NPY).</span>
              <Link className="btn btn-sm" to="/espace/ecg/import">Importer mon ECG</Link>
            </div>
          ) : (
            <>
              <div className="row between">
                {fc != null && dernierRec.prediction_id === derniereMesure?.prediction_id
                  ? <p className="kpi" style={{ margin: 0 }}>{Math.round(fc)}<small>bpm</small></p>
                  : <p className="muted" style={{ margin: 0 }}>Fréquence non calculée</p>}
                {dernierRec.qc_statut === 'ok'
                  ? <span className="badge badge-success"><Icon name="checkCircle" size={16} /> Signal de bonne qualité</span>
                  : <span className="badge badge-warning"><Icon name="alert" size={16} /> {dernierRec.qc_statut === 'inexploitable' ? 'Signal inexploitable' : 'Qualité à vérifier'}</span>}
              </div>
              <MiniTrace valeurs={trace} />
              {dernierRec.prediction_id
                ? <Link className="pill-link" to={`/espace/ecg/${dernierRec.prediction_id}`}>Voir les détails <Icon name="arrow" size={16} /></Link>
                : <Link className="pill-link" to="/espace/ecg/import">Importer un autre fichier <Icon name="arrow" size={16} /></Link>}
            </>
          )}
        </section>

        <section className="dash-hero reveal hide-easy" style={{ '--d': 1 }} aria-label="Cœur anatomique interactif">
          <HeartStage bpm={fc} delai={600} />
        </section>

        <section className="card assistant-card dash-assistant reveal" style={{ '--d': 2 }} aria-labelledby="t-ia">
          <div className="card-head" style={{ marginBottom: 0 }}>
            <h2 id="t-ia"><span className="ico ico-solid"><Icon name="sparkle" size={20} /></span> Votre assistante IA</h2>
            <span className="badge badge-info badge-live">Disponible</span>
          </div>
          <div className="assistant-scene">
            <div className="doc"><DoctorAvatar uid="dash" /></div>
            <p className="speech">Bonjour{prenom} ! Comment puis-je vous aider aujourd’hui ?</p>
          </div>
          <form className="ask" onSubmit={poser}>
            <label htmlFor="question-rapide" className="sr-only">Poser une question à CorIA</label>
            <input id="question-rapide" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Posez votre question…" maxLength={1000} autoComplete="off" />
            <button type="submit" className="btn" aria-label="Envoyer la question à CorIA"><Icon name="send" size={20} /></button>
          </form>
          <Link className="link-arrow" to="/espace/assistant">Ouvrir la consultation <Icon name="arrow" size={18} /></Link>
        </section>

        <section className="card dash-analyse reveal" style={{ '--d': 3 }} aria-labelledby="t-analyse">
          <div className="card-head">
            <h2 id="t-analyse"><span className="ico"><Icon name="chart" size={20} /></span> Analyse de vos ECG</h2>
            {pred && <Link className="link-arrow small" to={`/espace/ecg/${pred.id}`}>Consulter <Icon name="arrow" size={16} /></Link>}
          </div>
          {records == null ? <ChargementCarte /> : records.length === 0 ? (
            <div className="empty"><span className="ico"><Icon name="chart" size={28} /></span><strong>Pas encore d’analyse</strong><span>Vos résultats apparaîtront ici.</span></div>
          ) : (
            <div className="analyse-body">
              <Anneau valeur={analyses} total={records.length} libelle="ECG analysés" />
              <ul className="check-list" style={{ flex: 1, minWidth: 180 }}>
                {pred ? (
                  <>
                    <li><Icon name="checkCircle" size={18} /> {anomalies.length === 0 ? 'Aucune anomalie majeure repérée par le modèle' : <span>Signe(s) à vérifier : {anomalies.map((c) => NOMS_CLASSES[c] ?? c).join(', ')}</span>}</li>
                    <li><Icon name="checkCircle" size={18} /> Dernière analyse : {quand(pred.date)}</li>
                    <li><Icon name="info" size={18} /> Indication du modèle, à discuter avec votre médecin</li>
                  </>
                ) : <li><Icon name="info" size={18} /> Aucun ECG exploitable analysé pour l’instant.</li>}
              </ul>
            </div>
          )}
          {pred && <Link className="btn btn-secondary btn-sm" style={{ marginTop: 'var(--space-4)' }} to={`/espace/ecg/${pred.id}`}>Consulter mon analyse</Link>}
        </section>

        <section className="card dash-suivi reveal" style={{ '--d': 4 }} aria-labelledby="t-suivi">
          <div className="card-head">
            <h2 id="t-suivi"><span className="ico"><Icon name="calendar" size={20} /></span> Suivi et évolution</h2>
            <Link className="link-arrow small" to="/espace/suivi">Voir tout <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="segmented" role="group" aria-label="Période" style={{ marginBottom: 'var(--space-3)' }}>
            {Object.entries(PERIODES).map(([k, [lib]]) => <button key={k} type="button" aria-pressed={periode === k} onClick={() => setPeriode(k)}>{lib}</button>)}
          </div>
          {d == null ? <ChargementCarte /> : (
            <div key={periode}>
              {pointsFc.length
                ? <TrendChart titre="Fréquence cardiaque au fil de vos ECG" unite="bpm" points={pointsFc} reference={[60, 100]} hauteur={190} onPoint={(p) => nav(p.lien)} />
                : <div className="chart-empty"><p style={{ margin: 0 }}>Aucune mesure sur cette période.<br /><span className="small">Les mesures viennent de vos ECG analysés.</span></p></div>}
            </div>
          )}
        </section>

        <section className="card dash-activite reveal" style={{ '--d': 5 }} aria-labelledby="t-activite">
          <div className="card-head">
            <h2 id="t-activite"><span className="ico"><Icon name="clock" size={20} /></span> Activité récente</h2>
            <Link className="link-arrow small" to="/espace/chronologie">Historique <Icon name="arrow" size={16} /></Link>
          </div>
          {d == null ? <ChargementCarte /> : d.chronologie.length === 0 ? (
            <div className="empty"><span className="ico"><Icon name="clock" size={28} /></span><strong>Rien pour l’instant</strong><span>Commencez par parler à CorIA.</span></div>
          ) : (
            <ul className="activity">
              {d.chronologie.slice(0, 4).map((e, i) => (
                <li key={i}>
                  <Link to={e.lien ?? '/espace/chronologie'}>
                    <span className="ico" aria-hidden="true"><Icon name={ICONES_ACTIVITE[e.type] ?? 'clock'} size={20} /></span>
                    <span className="txt">
                      <strong>{e.titre}{(e.issue === 'urgence' || e.urgence) && <span className="badge badge-danger" style={{ marginInlineStart: 8 }}>190</span>}</strong>
                      <span>{quand(e.date)}</span>
                    </span>
                    <Icon name="chevron" size={18} className="chev" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="card safety-banner dash-banner reveal" style={{ '--d': 6 }} aria-label="Sécurité">
          <span className="warn" aria-hidden="true"><Icon name="alert" size={28} /></span>
          <p><strong>CorIA n’est pas un dispositif médical et ne pose aucun diagnostic.</strong><br />
            En cas de douleur dans la poitrine, de malaise ou d’essoufflement : appelez le 190.</p>
          <svg className="deco" viewBox="0 0 260 50" aria-hidden="true"><path d="M0 28h80l6-12 8 24 9-36 9 32 6-8h142" /></svg>
          <a className="btn btn-danger" href="tel:190"><Icon name="phone" size={20} /> Appeler le 190</a>
        </aside>
      </div>
    </div>
  )
}
