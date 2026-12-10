import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CoeurAnatomique from '../components/CoeurAnatomique.jsx'
import Icon from '../components/Icon.jsx'
import { TrendChart } from '../components/LineChart.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { avatarParId } from '../lib/avatars.js'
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

/** Donut de qualité du signal : part des dérivations sans défaut au contrôle qualité (mesure réelle). */
function DonutQualite({ ok, total }) {
  const r = 50, c = 2 * Math.PI * r
  const part = total ? ok / total : 0
  const pct = Math.round(part * 100)
  return (
    <div className="donut" role="img" aria-label={`Qualité du signal : ${ok} dérivations sur ${total} sans défaut, soit ${pct} %`}>
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} className="piste" />
        <circle cx="60" cy="60" r={r} className="valeur" strokeDasharray={`${(c * part).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 60 60)" />
      </svg>
      <span className="donut-txt" aria-hidden="true"><strong>{pct}%</strong><small>qualité signal</small></span>
    </div>
  )
}

function ChargementCarte() {
  return <div className="stack-sm" aria-hidden="true"><div className="skeleton" style={{ height: 22, width: '60%' }} /><div className="skeleton" style={{ height: 48 }} /><div className="skeleton" style={{ height: 16, width: '40%' }} /></div>
}

export default function Dashboard() {
  const { user, setDemande, demande } = useAuth()
  const { prefs } = usePrefs()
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
  const fcDuDernier = fc != null && dernierRec?.prediction_id != null && dernierRec.prediction_id === derniereMesure?.prediction_id
  const dansPlage = fc != null && fc >= 60 && fc <= 100
  const pointsFc = dansPeriode(evolution, PERIODES[periode][1]).map((p) => ({ date: dateCourte(p.date), dateLongue: dateLongue(p.date), valeur: p.fc_bpm, lien: `/espace/ecg/${p.prediction_id}` }))
  const prenom = user?.display_name ? ` ${user.display_name}` : ''
  const enAttente = demande?.statut === 'en_attente'
  const pred = d?.derniere_prediction
  const anomalies = (pred?.positifs ?? []).filter((c) => c !== 'NORM')
  const qc = dernierRec?.qc_derivations
  const avatar = avatarParId(prefs.avatar)

  const etat = enAttente
    ? { titre: 'Un ECG vous a été conseillé', sous: `Demandé le ${dateCourte(demande.created_at)} · à importer`, lien: '/espace/ecg/import' }
    : d?.dernier_etat
      ? { titre: d.dernier_etat.titre, sous: `Dernière orientation · ${quand(d.dernier_etat.date)}`, lien: d.dernier_etat.session_id ? `/espace/assistant/${d.dernier_etat.session_id}` : '/espace/suivi' }
      : { titre: 'Aucune orientation pour l’instant', sous: 'Parlez à CorIA pour faire le point', lien: '/espace/assistant' }

  const demander = (q) => nav('/espace/assistant', { state: q ? { question: q } : undefined })
  const poser = (e) => { e.preventDefault(); demander(question.trim()) }

  return (
    <div className="stack dash2">
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <header className="dash2-hello">
        <div>
          <h1>Bonjour{prenom}</h1>
          <p>Prenez soin de votre cœur, CorIA est là pour vous accompagner.</p>
        </div>
        <div className="dash2-mini hide-easy"><CoeurAnatomique bpm={fc} mini etiquette={false} /></div>
      </header>

      <div className="easy-actions show-easy">
        <Link className="btn" to="/espace/assistant"><Icon name="chat" size={30} /> Parler à CorIA</Link>
        <Link className="btn btn-secondary" to="/espace/ecg/import"><Icon name="upload" size={30} /> Importer mon ECG</Link>
        <Link className="btn btn-secondary" to="/espace/urgence"><Icon name="phone" size={30} /> Ma fiche urgence</Link>
      </div>

      {enAttente && <PendingEcgCard />}

      <section className="dash2-rangee">
        <div className="dash2-col">
          <Link to={etat.lien} className="card etat2">
            <span className="tuile" aria-hidden="true"><Icon name="heart" size={26} /></span>
            <span className="etat2-txt"><strong>Mon état cardiaque</strong><span>{d ? etat.titre : 'Chargement…'}</span></span>
            <span className="fleche" aria-hidden="true"><Icon name="arrow" size={18} /></span>
          </Link>

          <section className="card ecg2" aria-labelledby="t-ecg">
            <div className="card-titre">
              <h2 id="t-ecg"><Icon name="pulse" size={22} /> Mon dernier ECG</h2>
              {dernierRec && <span className="date">{quand(dernierRec.created_at)}</span>}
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
                <div className="ecg2-mesure">
                  {fcDuDernier
                    ? <span className="kpi2">{Math.round(fc)}<small> bpm</small></span>
                    : <span className="muted">Fréquence non calculée</span>}
                  {fcDuDernier && (dansPlage
                    ? <span className="pastille ok"><Icon name="check" size={16} /> Dans la plage 60–100</span>
                    : <span className="pastille alerte"><Icon name="alert" size={16} /> Hors de la plage 60–100</span>)}
                </div>
                <MiniTrace valeurs={trace} />
                {dernierRec.qc_statut !== 'ok' && <p className="small qc-note"><Icon name="alert" size={16} /> {dernierRec.qc_statut === 'inexploitable' ? 'Signal inexploitable' : 'Qualité du signal à vérifier'}</p>}
                <Link className="pill-link" to={dernierRec.prediction_id ? `/espace/ecg/${dernierRec.prediction_id}` : '/espace/ecg/import'}>
                  {dernierRec.prediction_id ? 'Voir les détails' : 'Importer un autre fichier'} <Icon name="arrow" size={16} />
                </Link>
              </>
            )}
          </section>
        </div>

        <section className="dash2-scene hide-easy" aria-label="Cœur anatomique animé">
          <CoeurAnatomique bpm={fc} />
        </section>

        <section className="card assistant2" aria-labelledby="t-ia">
          <div className="card-titre">
            <h2 id="t-ia"><Icon name="sparkle" size={22} /> Votre assistante IA</h2>
            <span className="pastille ok"><span className="point-vert" aria-hidden="true" /> En ligne</span>
          </div>
          <div className="assistant2-scene">
            <img src={avatar.src} alt={`Avatar de l’assistante CorIA : ${avatar.description}`} width="130" height="160" />
            <p className="bulle">Bonjour{prenom} ! Comment vous sentez-vous aujourd’hui ?</p>
          </div>
          <div className="assistant2-chips">
            {['J’ai des palpitations', 'Expliquer mon ECG'].map((q) => <button key={q} type="button" onClick={() => demander(q)}>{q}</button>)}
          </div>
          <div className="tuiles-rapides">
            <Link className="tuile-rapide principale" to="/espace/ecg/import"><Icon name="upload" size={22} /> Importer un ECG</Link>
            <Link className="tuile-rapide" to="/espace/journal"><Icon name="plus" size={22} /> Noter un symptôme</Link>
          </div>
          <form className="ask2" onSubmit={poser}>
            <label htmlFor="question-rapide" className="sr-only">Votre question</label>
            <input id="question-rapide" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Posez votre question…" maxLength={1000} autoComplete="off" />
            <button type="submit" aria-label="Envoyer la question à CorIA"><Icon name="send" size={20} /></button>
          </form>
          <p className="small muted" style={{ margin: 0 }}>Assistante virtuelle (IA) : aucun médecin ne répond à sa place.</p>
        </section>
      </section>

      <section className="dash2-rangee">
        <section className="card" aria-labelledby="t-analyse">
          <div className="card-titre">
            <h2 id="t-analyse">Analyse de votre ECG</h2>
            {pred && <Link className="lien-fleche" to={`/espace/ecg/${pred.id}`}>Voir l’analyse <span aria-hidden="true">→</span></Link>}
          </div>
          {records == null ? <ChargementCarte /> : !dernierRec ? (
            <p className="muted" style={{ margin: 0 }}>Importez un ECG : son contrôle qualité et l’indication du modèle apparaîtront ici.</p>
          ) : (
            <div className="analyse2">
              {qc && <DonutQualite ok={qc.ok} total={qc.total} />}
              <ul className="analyse2-liste">
                {pred && dernierRec.prediction_id === pred.id && (anomalies.length
                  ? <li className="alerte"><span className="puce" aria-hidden="true">!</span>À vérifier : {anomalies.map((c) => NOMS_CLASSES[c] ?? c).join(', ')}</li>
                  : <li><span className="puce" aria-hidden="true">✓</span>Aucune anomalie repérée par le modèle</li>)}
                {fcDuDernier && <li className={dansPlage ? '' : 'alerte'}><span className="puce" aria-hidden="true">{dansPlage ? '✓' : '!'}</span>Fréquence {dansPlage ? 'dans' : 'hors de'} la plage 60–100</li>}
                {qc && <li className={qc.ok === qc.total ? '' : 'alerte'}><span className="puce" aria-hidden="true">{qc.ok === qc.total ? '✓' : '!'}</span>{qc.ok} dérivations sur {qc.total} sans défaut</li>}
              </ul>
            </div>
          )}
          <p className="small muted" style={{ margin: 0 }}>Indication du modèle, à montrer à votre médecin. Ce n’est pas un diagnostic.</p>
        </section>

        <section className="card" aria-labelledby="t-suivi">
          <div className="card-titre">
            <h2 id="t-suivi">Suivi et évolution</h2>
            <Link className="lien-fleche" to="/espace/suivi">Voir tout <span aria-hidden="true">→</span></Link>
          </div>
          <div className="segmented" role="group" aria-label="Période">
            {Object.entries(PERIODES).map(([k, [lib]]) => <button key={k} type="button" aria-pressed={periode === k} onClick={() => setPeriode(k)}><span aria-hidden="true">{k}</span><span className="sr-only">{lib}</span></button>)}
          </div>
          {d == null ? <ChargementCarte /> : (
            <div key={periode}>
              {pointsFc.length
                ? <TrendChart titre="Fréquence cardiaque au fil de vos ECG" unite="bpm" points={pointsFc} reference={[60, 100]} hauteur={180} onPoint={(p) => nav(p.lien)} />
                : <div className="chart-empty"><p style={{ margin: 0 }}>Aucune mesure sur cette période.<br /><span className="small">Les mesures viennent de vos ECG analysés.</span></p></div>}
            </div>
          )}
          <p className="small muted" style={{ margin: 0 }}>Zone bleutée : repère adulte 60–100 bpm.</p>
        </section>

        <section className="card" aria-labelledby="t-activite">
          <div className="card-titre">
            <h2 id="t-activite">Activité récente</h2>
            <Link className="lien-fleche" to="/espace/suivi?onglet=chronologie">Historique <span aria-hidden="true">→</span></Link>
          </div>
          {d == null ? <ChargementCarte /> : d.chronologie.length === 0 ? (
            <div className="empty"><span className="ico"><Icon name="clock" size={28} /></span><strong>Rien pour l’instant</strong><span>Commencez par parler à CorIA.</span></div>
          ) : (
            <ul className="activity">
              {d.chronologie.slice(0, 4).map((e, i) => (
                <li key={i}>
                  <Link to={e.lien ?? '/espace/suivi?onglet=chronologie'}>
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
      </section>

      <aside className="card bandeau2" aria-label="Sécurité">
        <svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2L1 21h22z" fill="#1D4ED8" /><path d="M12 9v5M12 17.5v.5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></svg>
        <p><strong>CorIA n’est pas un dispositif médical et ne pose aucun diagnostic.</strong><br />
          En cas de douleur dans la poitrine, de malaise ou d’essoufflement : appelez le <a className="pastille-190" href="tel:190">190</a></p>
        <svg className="deco" width="260" height="50" viewBox="0 0 260 50" aria-hidden="true"><path d="M0 28 H120 L128 28 L134 14 L142 44 L150 4 L158 38 L164 28 H260" /></svg>
      </aside>
    </div>
  )
}
