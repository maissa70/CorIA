import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { TrendChart } from '../components/LineChart.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { AVATARS } from '../lib/avatars.js'
import { api } from '../lib/api.js'
import { dansPeriode, dateCourte, dateLongue, PERIODES, quand } from '../lib/format.js'
import { ListeChronologie } from './Dashboard.jsx'
import { QUALITE, resumeRecord } from './EcgHub.jsx'

const ONGLETS = [
  ['vue', 'Vue générale'],
  ['chronologie', 'Chronologie'],
  ['journal', 'Journal des symptômes'],
  ['comparaison', 'Comparer deux ECG'],
]
/* Anciens onglets (liens déjà partagés) : ramenés vers le bon onglet et le bon filtre */
const ANCIENS = { evolution: ['vue'], demandes: ['chronologie', 'demande_ecg'], consultations: ['chronologie', 'conversation'] }
/* Filtres courts de la carte « Chronologie » de la vue générale (maquette) */
const FILTRES_COURTS = { tout: 'Tout', ecg: 'ECG', consult: 'Consultations', symptome: 'Symptômes' }
const dansFiltreCourt = (e, f) => f === 'tout'
  || (f === 'ecg' && ['prediction', 'ecg_inexploitable', 'demande_ecg'].includes(e.type))
  || (f === 'consult' && ['conversation', 'orientation'].includes(e.type))
  || (f === 'symptome' && e.type === 'symptome')
const moyenne = (l) => (l.length ? l.reduce((s, x) => s + x, 0) / l.length : null)

const SERIES = [
  { cle: 'fc_bpm', titre: 'Fréquence cardiaque', unite: 'bpm', reference: [60, 100] },
  { cle: 'qtc_bazett_ms', titre: 'QTc (Bazett)', unite: 'ms', reference: [350, 450] },
  { cle: 'qrs_ms', titre: 'Durée du QRS', unite: 'ms', reference: [70, 110] },
]

function Vide({ icone, titre, texte, action }) {
  return (
    <div className="empty">
      <span className="ico"><Icon name={icone} size={28} /></span>
      <strong>{titre}</strong>
      {texte && <span>{texte}</span>}
      {action}
    </div>
  )
}

function Chargement() {
  return <div className="stack-sm" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}</div>
}

function points(evolution, cle, jours) {
  return dansPeriode(evolution, jours)
    .filter((p) => p[cle] != null)
    .map((p) => ({ date: dateCourte(p.date), dateLongue: dateLongue(p.date), valeur: Math.round(p[cle]), lien: `/espace/ecg/${p.prediction_id}` }))
}

function Periode({ valeur, onChange }) {
  return (
    <div className="segmented" role="group" aria-label="Période">
      {Object.entries(PERIODES).map(([k, [lib]]) => <button key={k} type="button" aria-pressed={valeur === k} onClick={() => onChange(k)}>{lib}</button>)}
    </div>
  )
}

export default function Suivi() {
  const nav = useNavigate()
  const { prefs } = usePrefs()
  const [params, setParams] = useSearchParams()
  const demande = params.get('onglet')
  const ancien = ANCIENS[demande]
  const onglet = ancien ? ancien[0] : ONGLETS.some(([k]) => k === demande) ? demande : 'vue'
  const choisir = (k) => setParams(k === 'vue' ? {} : { onglet: k }, { replace: true })
  const refs = useRef({})

  const [tdb, setTdb] = useState(null)
  const [chrono, setChrono] = useState(null)
  const [sessions, setSessions] = useState(null)
  const [records, setRecords] = useState(null)
  const [symptomes, setSymptomes] = useState(null)
  const [erreur, setErreur] = useState('')
  const [filtre, setFiltre] = useState(ancien?.[1] ?? 'tout')
  const [filtreCourt, setFiltreCourt] = useState('tout')
  const [periodeFc, setPeriodeFc] = useState('3m')

  useEffect(() => {
    const echec = (e) => setErreur(e.message)
    api('/history/dashboard').then(setTdb).catch(echec)
    api('/history/timeline').then(setChrono).catch(echec)
    api('/chat/sessions').then(setSessions).catch(echec)
    api('/ecg/records').then(setRecords).catch(echec)
    api('/history/symptoms').then(setSymptomes).catch(echec)
  }, [])

  const evolution = useMemo(() => tdb?.evolution ?? [], [tdb])
  const analyses = (records ?? []).filter((r) => r.prediction_id)
  const urgences = (sessions ?? []).filter((s) => s.urgence).length
  // Indicateurs calculés sur les vraies données (rien d'inventé : « — » quand il n'y a pas de mesure)
  const fc30 = dansPeriode(evolution, 30).map((p) => p.fc_bpm).filter((v) => v != null)
  const fcPrec = evolution.filter((p) => {
    const j = (Date.now() - new Date(p.date).getTime()) / 864e5
    return j > 30 && j <= 60 && p.fc_bpm != null
  }).map((p) => p.fc_bpm)
  const moy30 = moyenne(fc30)
  const ecart = moy30 != null && fcPrec.length ? Math.round(moy30 - moyenne(fcPrec)) : null
  const dernierSymptome = symptomes?.[0]

  const clavier = (e, i) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? -i : e.key === 'End' ? ONGLETS.length - 1 - i : null
    if (d == null) return
    e.preventDefault()
    const k = ONGLETS[(i + d + ONGLETS.length) % ONGLETS.length][0]
    choisir(k)
    refs.current[k]?.focus()
  }

  const FILTRES = { tout: 'Tout', conversation: 'Consultations', orientation: 'Orientations', demande_ecg: 'Demandes d’ECG', prediction: 'Résultats ECG', symptome: 'Symptômes' }
  const chronoFiltree = (chrono ?? []).filter((e) => filtre === 'tout' || e.type === filtre || (filtre === 'prediction' && e.type === 'ecg_inexploitable'))

  return (
    <div className="stack suivi3">
      <div className="page-head">
        <div>
          <h1>Mon suivi</h1>
          <p>Consultations, ECG, symptômes et mesures, réunis sur une seule ligne du temps.</p>
        </div>
        <div className="row">
          <Link className="btn btn-secondary" to="/espace/journal"><Icon name="plus" /> Noter un symptôme</Link>
          <Link className="btn" to="/espace/ecg/import"><Icon name="upload" /> Importer un ECG</Link>
        </div>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="tabs onglets3" role="tablist" aria-label="Vues du suivi">
        {ONGLETS.map(([k, lib], i) => (
          <button key={k} ref={(el) => { refs.current[k] = el }} type="button" role="tab" id={`tab-${k}`} aria-controls={`panel-${k}`}
            aria-selected={onglet === k} tabIndex={onglet === k ? 0 : -1} onClick={() => choisir(k)} onKeyDown={(e) => clavier(e, i)}>
            {lib}
          </button>
        ))}
      </div>

      <section role="tabpanel" id={`panel-${onglet}`} aria-labelledby={`tab-${onglet}`} className="stack page-anim" key={onglet} tabIndex={-1}>
        {onglet === 'vue' && (
          <>
            <div className="indicateurs">
              <div className="card indicateur">
                <span className="n">Fréquence moyenne · 30 j</span>
                <span className="v">{moy30 != null ? <>{Math.round(moy30)} <small>bpm</small></> : '—'}</span>
                <span className="s">{moy30 == null ? 'aucun ECG sur 30 jours' : ecart != null ? `${ecart > 0 ? '+' : ecart < 0 ? '−' : ''}${Math.abs(ecart)} bpm vs les 30 jours précédents` : `${fc30.length} ECG sur 30 jours`}</span>
              </div>
              <div className="card indicateur">
                <span className="n">ECG analysés</span>
                <span className="v">{records ? analyses.length : '–'}</span>
                <span className="s">{analyses[0] ? `dernier ${quand(analyses[0].created_at).toLowerCase()}` : 'aucun pour l’instant'}</span>
              </div>
              <div className="card indicateur">
                <span className="n">Symptômes notés</span>
                <span className="v">{symptomes ? symptomes.length : '–'}</span>
                <span className="s">{dernierSymptome ? `dernier : ${dernierSymptome.type.toLowerCase()}, ${quand(dernierSymptome.created_at).toLowerCase()}` : 'aucun pour l’instant'}</span>
              </div>
              <div className="card indicateur">
                <span className="n">Orientations urgentes</span>
                <span className="v">{sessions ? urgences : '–'}</span>
                <span className="s">depuis l’inscription</span>
              </div>
            </div>
            <PendingEcgCard compact />
            <div className="suivi3-grille">
              <section className="card" aria-labelledby="t-fc">
                <div className="card-titre">
                  <h2 id="t-fc">Fréquence cardiaque</h2>
                  <Periode valeur={periodeFc} onChange={setPeriodeFc} />
                </div>
                {tdb == null ? <div className="skeleton" style={{ height: 220 }} /> : points(evolution, 'fc_bpm', PERIODES[periodeFc][1]).length
                  ? <TrendChart titre="Fréquence cardiaque au fil de vos ECG" unite="bpm" reference={[60, 100]} hauteur={220} points={points(evolution, 'fc_bpm', PERIODES[periodeFc][1])} onPoint={(p) => nav(p.lien)} />
                  : <p className="chart-empty">Pas encore de valeur mesurable sur cette période.</p>}
                <p className="small muted" style={{ margin: 0 }}>Chaque point est un ECG importé. Les symptômes notés apparaissent dans la chronologie.</p>
                {evolution.length > 0 && (
                  <details className="disclosure">
                    <summary>Autres mesures : QTc et durée du QRS</summary>
                    <div className="stack">
                      {SERIES.slice(1).map((serie) => {
                        const pts = points(evolution, serie.cle, PERIODES[periodeFc][1])
                        return (
                          <div key={serie.cle}>
                            <h3 style={{ fontSize: 'var(--fs-base)', margin: '0 0 6px' }}>{serie.titre} <span className="small muted">· repère {serie.reference[0]}–{serie.reference[1]} {serie.unite}</span></h3>
                            {pts.length ? <TrendChart titre={serie.titre} unite={serie.unite} reference={serie.reference} hauteur={160} points={pts} onPoint={(p) => nav(p.lien)} />
                              : <p className="chart-empty">Pas encore de valeur mesurable sur cette période.</p>}
                          </div>
                        )
                      })}
                      <p className="small muted" style={{ margin: 0 }}>Ces repères sont indicatifs. Seul votre médecin peut interpréter l’évolution de vos mesures.</p>
                    </div>
                  </details>
                )}
              </section>
              <section className="card" aria-labelledby="t-recent">
                <div className="card-titre">
                  <h2 id="t-recent">Chronologie</h2>
                  <div className="chips" role="group" aria-label="Filtrer les derniers événements">
                    {Object.entries(FILTRES_COURTS).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={filtreCourt === k} onClick={() => setFiltreCourt(k)}>{v}</button>)}
                  </div>
                </div>
                {chrono == null ? <Chargement /> : (() => {
                  const l = chrono.filter((e) => dansFiltreCourt(e, filtreCourt)).slice(0, 5)
                  return l.length ? <ListeChronologie evenements={l} /> : <Vide icone="history" titre="Rien à afficher" texte="Aucun événement de ce type pour l’instant." />
                })()}
                <button type="button" className="link-arrow" onClick={() => choisir('chronologie')}>Toute la chronologie <Icon name="arrow" size={16} /></button>
              </section>
            </div>
            <section className="bandeau-coria" aria-label="Faire le point avec CorIA">
              <span className="visages-mini" aria-hidden="true">
                {[AVATARS.find((a) => a.id === Number(prefs.avatar)) ?? AVATARS[0], AVATARS.find((a) => a.id !== Number(prefs.avatar))].map((a) => <img key={a.id} src={a.mini} alt="" width="44" height="44" />)}
              </span>
              <p>Notez vos symptômes au fil des jours : votre médecin verra quand et dans quel contexte ils surviennent.</p>
              <Link className="bandeau-coria-btn" to="/espace/assistant">Faire le point avec CorIA</Link>
            </section>
          </>
        )}

        {onglet === 'chronologie' && (
          <section className="card" aria-labelledby="t-chrono">
            <div className="card-head"><h2 id="t-chrono"><span className="ico"><Icon name="history" size={20} /></span> Chronologie complète</h2></div>
            <div className="chips" role="group" aria-label="Filtrer la chronologie" style={{ marginBottom: 'var(--space-4)' }}>
              {Object.entries(FILTRES).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={filtre === k} onClick={() => setFiltre(k)}>{v}</button>)}
            </div>
            {chrono == null ? <Chargement /> : chronoFiltree.length ? <ListeChronologie evenements={chronoFiltree} />
              : <Vide icone="history" titre="Rien à afficher" texte="Aucun événement de ce type pour l’instant." />}
          </section>
        )}

        {onglet === 'journal' && (
          <section className="card" aria-labelledby="t-journal">
            <div className="card-head between">
              <h2 id="t-journal"><span className="ico"><Icon name="book" size={20} /></span> Journal des symptômes</h2>
              <Link className="btn btn-sm" to="/espace/journal"><Icon name="plus" size={18} /> Nouvelle entrée</Link>
            </div>
            {symptomes == null ? <Chargement /> : symptomes.length === 0
              ? <Vide icone="book" titre="Journal vide" texte="Notez vos palpitations, votre fatigue ou vos vertiges : votre médecin verra quand et dans quel contexte."
                action={<Link className="btn" to="/espace/journal">Noter un symptôme</Link>} />
              : (
                <ul className="rec-list">
                  {symptomes.map((s) => (
                    <li key={s.id}>
                      <Link className="rec-item" to="/espace/journal">
                        <span className="ico" aria-hidden="true"><Icon name="heart" size={20} /></span>
                        <span className="txt"><strong>{s.type}</strong><span>{quand(s.created_at)}{s.note ? ` — ${s.note}` : ''}</span></span>
                        <span className={`badge ${s.intensite >= 7 ? 'badge-warning' : 'badge-neutral'}`}>{s.intensite}/10</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
          </section>
        )}

        {onglet === 'comparaison' && (
          <section className="card" aria-labelledby="t-comp">
            <div className="card-head"><h2 id="t-comp"><span className="ico"><Icon name="compare" size={20} /></span> Comparer deux ECG</h2></div>
            {records == null ? <Chargement /> : analyses.length < 2
              ? <Vide icone="compare" titre="Il faut au moins deux ECG analysés" texte={`Vous en avez ${analyses.length}. Importez-en un autre pour superposer les tracés.`}
                action={<Link className="btn" to="/espace/ecg/import">Importer un ECG</Link>} />
              : (
                <div className="stack">
                  <p className="muted" style={{ margin: 0 }}>Superposez deux tracés et comparez leurs mesures. Choisissez un examen récent à comparer au précédent :</p>
                  <ul className="rec-list">
                    {analyses.slice(0, -1).map((r, i) => {
                      const prec = analyses[i + 1]
                      return (
                        <li key={r.id}>
                          <Link className="rec-item" to={`/espace/ecg/comparer?a=${prec.id}&b=${r.id}`}>
                            <span className="ico" aria-hidden="true"><Icon name="compare" size={20} /></span>
                            <span className="txt"><strong>{dateCourte(prec.created_at)} → {dateCourte(r.created_at)}</strong><span>{resumeRecord(r)}</span></span>
                            <span className={`badge ${r.qc_statut === 'ok' ? 'badge-success' : 'badge-warning'}`}>{QUALITE[r.qc_statut] ?? r.qc_statut}</span>
                            <Icon name="chevron" size={18} />
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                  <div><Link className="btn btn-secondary" to="/espace/ecg/comparer"><Icon name="compare" /> Choisir librement deux ECG</Link></div>
                </div>
              )}
          </section>
        )}
      </section>
    </div>
  )
}
