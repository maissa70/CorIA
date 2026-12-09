import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { TrendChart } from '../components/LineChart.jsx'
import CoriaAvatar from '../components/CoriaAvatar.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { AVATARS } from '../lib/avatars.js'
import { api } from '../lib/api.js'
import { dansPeriode, dateCourte, dateLongue, PERIODES, quand } from '../lib/format.js'
import { ListeChronologie } from './Dashboard.jsx'
import { QUALITE, resumeRecord } from './EcgHub.jsx'

const ONGLETS = [
  ['vue', 'Vue générale', 'home'],
  ['chronologie', 'Chronologie', 'history'],
  ['journal', 'Journal', 'book'],
  ['demandes', 'Demandes d’ECG', 'file'],
  ['consultations', 'Consultations', 'chat'],
  ['evolution', 'Évolution', 'trend'],
  ['comparaison', 'Comparaison', 'compare'],
]

const SERIES = [
  { cle: 'fc_bpm', titre: 'Fréquence cardiaque', unite: 'bpm', reference: [60, 100] },
  { cle: 'qtc_bazett_ms', titre: 'QTc (Bazett)', unite: 'ms', reference: [350, 450] },
  { cle: 'qrs_ms', titre: 'Durée du QRS', unite: 'ms', reference: [70, 110] },
]

const STATUT_DEMANDE = { en_attente: ['En attente', 'badge-warning'], recu: ['Reçu', 'badge-success'], annule: ['Annulée', 'badge-neutral'] }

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
  const { prefs, set } = usePrefs()
  const [params, setParams] = useSearchParams()
  const onglet = ONGLETS.some(([k]) => k === params.get('onglet')) ? params.get('onglet') : 'vue'
  const choisir = (k) => setParams(k === 'vue' ? {} : { onglet: k }, { replace: true })
  const refs = useRef({})

  const [tdb, setTdb] = useState(null)
  const [chrono, setChrono] = useState(null)
  const [sessions, setSessions] = useState(null)
  const [records, setRecords] = useState(null)
  const [symptomes, setSymptomes] = useState(null)
  const [erreur, setErreur] = useState('')
  const [periode, setPeriode] = useState('1a')
  const [filtre, setFiltre] = useState('tout')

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
  const demandes = (chrono ?? []).filter((e) => e.type === 'demande_ecg')
  const urgences = (sessions ?? []).filter((s) => s.urgence).length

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
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Mon suivi</h1>
          <p>Tout votre parcours au même endroit : consultations, ECG, symptômes et évolution de vos mesures.</p>
        </div>
        <div className="row">
          <Link className="btn btn-secondary" to="/espace/journal"><Icon name="plus" /> Noter un symptôme</Link>
          <Link className="btn" to="/espace/ecg/import"><Icon name="upload" /> Importer un ECG</Link>
        </div>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="tabs" role="tablist" aria-label="Sections du suivi">
        {ONGLETS.map(([k, lib, ico], i) => (
          <button key={k} ref={(el) => { refs.current[k] = el }} type="button" role="tab" id={`tab-${k}`} aria-controls={`panel-${k}`}
            aria-selected={onglet === k} tabIndex={onglet === k ? 0 : -1} onClick={() => choisir(k)} onKeyDown={(e) => clavier(e, i)}>
            <Icon name={ico} size={17} /> {lib}
          </button>
        ))}
      </div>

      <section role="tabpanel" id={`panel-${onglet}`} aria-labelledby={`tab-${onglet}`} className="stack page-anim" key={onglet} tabIndex={-1}>
        {onglet === 'vue' && (
          <>
            <div className="stat-row">
              <div className="card stat reveal"><span className="n"><Icon name="chat" size={18} /> Consultations</span><span className="v">{sessions ? sessions.length : '–'}</span></div>
              <div className="card stat reveal" style={{ '--d': 1 }}><span className="n"><Icon name="pulse" size={18} /> ECG analysés</span><span className="v">{records ? analyses.length : '–'}</span></div>
              <div className="card stat reveal" style={{ '--d': 2 }}><span className="n"><Icon name="book" size={18} /> Symptômes notés</span><span className="v">{symptomes ? symptomes.length : '–'}</span></div>
              <div className="card stat reveal" style={{ '--d': 3 }}><span className="n"><Icon name="alert" size={18} /> Orientations urgentes</span><span className="v">{sessions ? urgences : '–'}</span></div>
            </div>
            <PendingEcgCard compact />
            <section className="card coach-card reveal" aria-labelledby="t-coach">
              <CoriaAvatar portrait className="coach-portrait" etat="ecoute" />
              <div className="stack-sm">
                <h2 id="t-coach" style={{ margin: 0 }}>CorIA suit votre parcours avec vous</h2>
                <p className="muted" style={{ margin: 0 }}>
                  {records == null || sessions == null ? 'Je rassemble vos données…'
                    : analyses.length === 0 && sessions.length === 0 ? 'Rien à suivre pour l’instant : commencez par me décrire ce que vous ressentez.'
                      : `Vous avez ${sessions.length} consultation${sessions.length > 1 ? 's' : ''} et ${analyses.length} ECG analysé${analyses.length > 1 ? 's' : ''}. Notez vos symptômes au fil des jours : votre médecin verra quand et dans quel contexte ils surviennent.`}
                </p>
                <div className="row">
                  <Link className="btn btn-sm" to="/espace/assistant"><Icon name="chat" size={18} /> Faire le point avec CorIA</Link>
                </div>
                <div className="visage-switch" role="group" aria-label="Changer le visage de CorIA">
                  {AVATARS.map((a) => (
                    <button key={a.id} type="button" aria-pressed={Number(prefs.avatar) === a.id} onClick={() => set('avatar', a.id)} title={`Visage ${a.id}`}>
                      <img src={a.mini} alt={`Visage ${a.id} : ${a.description}`} width="40" height="40" loading="lazy" />
                    </button>
                  ))}
                </div>
              </div>
            </section>
            <div className="suivi-grid">
              <section className="card reveal" aria-labelledby="t-fc">
                <div className="card-head between">
                  <h2 id="t-fc"><span className="ico"><Icon name="heart" size={20} /></span> Fréquence cardiaque</h2>
                  <Periode valeur={periode} onChange={setPeriode} />
                </div>
                {tdb == null ? <div className="skeleton" style={{ height: 190 }} /> : points(evolution, 'fc_bpm', PERIODES[periode][1]).length
                  ? <TrendChart titre="Fréquence cardiaque au fil de vos ECG" unite="bpm" reference={[60, 100]} hauteur={190} points={points(evolution, 'fc_bpm', PERIODES[periode][1])} onPoint={(p) => nav(p.lien)} />
                  : <p className="chart-empty">Pas encore de valeur mesurable sur cette période.</p>}
              </section>
              <section className="card reveal" style={{ '--d': 1 }} aria-labelledby="t-recent">
                <div className="card-head between">
                  <h2 id="t-recent"><span className="ico"><Icon name="history" size={20} /></span> Derniers événements</h2>
                  <button type="button" className="link-arrow" onClick={() => choisir('chronologie')}>Tout voir <Icon name="arrow" size={16} /></button>
                </div>
                {chrono == null ? <Chargement /> : <ListeChronologie evenements={chrono.slice(0, 5)} />}
              </section>
            </div>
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

        {onglet === 'demandes' && (
          <section className="card" aria-labelledby="t-dem">
            <div className="card-head"><h2 id="t-dem"><span className="ico"><Icon name="file" size={20} /></span> Demandes d’ECG</h2></div>
            <p className="muted">Quand CorIA conseille un ECG pendant une consultation, une demande est créée. Elle passe à « reçu » dès que vous importez le fichier.</p>
            <PendingEcgCard compact />
            {chrono == null ? <Chargement /> : demandes.length === 0
              ? <Vide icone="file" titre="Aucune demande d’ECG" texte="CorIA n’a pas encore conseillé d’ECG." />
              : (
                <ul className="rec-list">
                  {demandes.map((d, i) => {
                    const [lib, cls] = STATUT_DEMANDE[d.statut] ?? [d.statut, 'badge-neutral']
                    return (
                      <li key={i}>
                        <div className="rec-item">
                          <span className="ico" aria-hidden="true"><Icon name="file" size={20} /></span>
                          <span className="txt"><strong>{d.titre}</strong><span>Mise à jour : {dateLongue(d.date)}</span></span>
                          <span className={`badge ${cls}`}>{lib}</span>
                          {d.statut === 'en_attente' && <Link className="btn btn-sm" to="/espace/ecg/import">Importer</Link>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
          </section>
        )}

        {onglet === 'consultations' && (
          <section className="card" aria-labelledby="t-cons">
            <div className="card-head between">
              <h2 id="t-cons"><span className="ico"><Icon name="chat" size={20} /></span> Consultations avec CorIA</h2>
              <Link className="btn btn-sm" to="/espace/assistant"><Icon name="plus" size={18} /> Nouvelle consultation</Link>
            </div>
            {sessions == null ? <Chargement /> : sessions.length === 0
              ? <Vide icone="chat" titre="Aucune consultation" texte="Décrivez ce que vous ressentez à CorIA : il vous oriente et vous dit si un ECG est utile."
                action={<Link className="btn" to="/espace/assistant">Parler à CorIA</Link>} />
              : (
                <ul className="rec-list">
                  {sessions.map((s) => (
                    <li key={s.id}>
                      <Link className="rec-item" to={`/espace/assistant/${s.id}`}>
                        <span className="ico" aria-hidden="true"><Icon name="chat" size={20} /></span>
                        <span className="txt"><strong>{s.title}</strong><span>{quand(s.updated_at)}</span></span>
                        {s.urgence && <span className="badge badge-danger">Urgence · 190</span>}
                        <Icon name="chevron" size={18} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
          </section>
        )}

        {onglet === 'evolution' && (
          <>
            <div className="row between">
              <p className="muted" style={{ margin: 0 }}>Mesures calculées sur chacun de vos ECG analysés. La bande bleue indique l’intervalle habituel chez l’adulte. Cliquez sur un point pour ouvrir l’ECG.</p>
              <Periode valeur={periode} onChange={setPeriode} />
            </div>
            {tdb == null ? <Chargement /> : evolution.length === 0
              ? <div className="card"><Vide icone="trend" titre="Pas encore d’évolution" texte="Importez au moins un ECG pour voir vos mesures ici." action={<Link className="btn" to="/espace/ecg/import">Importer un ECG</Link>} /></div>
              : (
                <div className="suivi-grid">
                  {SERIES.map((s, i) => {
                    const pts = points(evolution, s.cle, PERIODES[periode][1])
                    return (
                      <section key={s.cle} className="card reveal" style={{ '--d': i }} aria-labelledby={`t-${s.cle}`}>
                        <div className="card-head"><h2 id={`t-${s.cle}`}>{s.titre}</h2><span className="small muted">Repère : {s.reference[0]}–{s.reference[1]} {s.unite}</span></div>
                        {pts.length ? <TrendChart titre={s.titre} unite={s.unite} reference={s.reference} hauteur={180} points={pts} onPoint={(p) => nav(p.lien)} />
                          : <p className="chart-empty">Pas encore de valeur mesurable sur cette période.</p>}
                      </section>
                    )
                  })}
                </div>
              )}
            <p className="small muted">Ces repères sont indicatifs. Seul votre médecin peut interpréter l’évolution de vos mesures.</p>
          </>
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
