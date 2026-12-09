import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon, { Logo } from '../components/Icon.jsx'
import { api, telecharger } from '../lib/api.js'
import { dateCourte, dateLongue, ISSUES, NOMS_CLASSES, quand } from '../lib/format.js'
import { QUALITE, resumeRecord } from './EcgHub.jsx'

const TYPES = { consultation: 'Préparation de consultation', resultat: 'Résultat ECG', export: 'Export complet' }
const FILTRES = { tout: 'Tous', resultat: 'Résultats ECG', consultation: 'Consultation', export: 'Export' }

/** Aperçu fidèle aux données affichées par l'application ; le PDF reste la référence. */
function Apercu({ rapport, tdb }) {
  const [detail, setDetail] = useState(null)
  const [erreur, setErreur] = useState('')
  useEffect(() => {
    setDetail(null); setErreur('')
    if (rapport.type !== 'resultat') return undefined
    let actif = true
    api(`/ecg/predictions/${rapport.prediction_id}`).then((p) => { if (actif) setDetail(p) }).catch((e) => { if (actif) setErreur(e.message) })
    return () => { actif = false }
  }, [rapport.type, rapport.prediction_id])

  return (
    <article className="paper" aria-label={`Aperçu : ${rapport.titre}`}>
      <div className="paper-head">
        <span className="brand" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Logo size={26} uid="paper" /> CorIA</span>
        <span className="small muted">{rapport.date ? dateLongue(rapport.date) : 'Généré à la demande'}</span>
      </div>
      <h2 style={{ marginTop: 0 }}>{rapport.titre}</h2>

      {rapport.type === 'resultat' && (
        erreur ? <p className="error-text" role="alert">{erreur}</p>
          : !detail ? <div className="stack-sm" aria-hidden="true"><div className="skeleton" style={{ height: 18 }} /><div className="skeleton" style={{ height: 80 }} /></div>
            : (
              <div className="stack-sm">
                <p><strong>En bref :</strong> {detail.resume.message}</p>
                <p className="small muted">Modèle : {detail.modele} · Qualité du signal : {detail.resume.qualite}</p>
                {detail.resume.classes.length > 0 && (
                  <p><strong>Éléments repérés (à vérifier avec un médecin) :</strong> {detail.resume.classes.map((c) => NOMS_CLASSES[c.classe] ?? c.classe).join(', ')}</p>
                )}
                <table className="table small">
                  <caption className="sr-only">Mesures principales</caption>
                  <thead><tr><th scope="col">Mesure</th><th scope="col">Valeur</th><th scope="col">Repère</th></tr></thead>
                  <tbody>
                    {detail.resume.mesures.filter((m) => ['fc_bpm', 'pr_ms', 'qrs_ms', 'qtc_bazett_ms', 'axe_qrs_deg'].includes(m.cle)).map((m) => (
                      <tr key={m.cle}><td>{m.nom}</td><td className="num">{m.valeur_texte}{m.valeur != null ? ` ${m.unite}` : ''}</td><td>{m.etat}</td></tr>
                    ))}
                  </tbody>
                </table>
                {detail.rapport_llm?.rapport
                  ? <p className="small"><Icon name="sparkle" size={16} /> Le PDF inclut l’explication rédigée par CorIA.</p>
                  : <p className="small muted">L’explication rédigée par CorIA n’a pas encore été demandée : <Link to={`/espace/ecg/${rapport.prediction_id}`}>la générer depuis le résultat</Link>.</p>}
                <p className="small muted">{detail.resume.avertissement}</p>
              </div>
            )
      )}

      {rapport.type === 'consultation' && (
        <div className="stack-sm">
          <p>Document à apporter à votre médecin : profil, derniers symptômes, orientations de CorIA, derniers résultats ECG et questions à poser.</p>
          <h3>Derniers symptômes</h3>
          {tdb?.symptomes?.length ? <ul>{tdb.symptomes.map((s) => <li key={s.id}>{dateCourte(s.created_at)} — {s.type} ({s.intensite}/10)</li>)}</ul> : <p className="small muted">Aucun symptôme noté.</p>}
          <h3>Dernière orientation</h3>
          <p>{tdb?.dernier_etat ? `${dateCourte(tdb.dernier_etat.date)} — ${ISSUES[tdb.dernier_etat.issue] ?? tdb.dernier_etat.titre}` : <span className="small muted">Aucune orientation pour l’instant.</span>}</p>
          <h3>Dernier résultat ECG</h3>
          <p>{tdb?.derniere_prediction ? `${dateCourte(tdb.derniere_prediction.date)} — ${tdb.derniere_prediction.texte}` : <span className="small muted">Aucun ECG analysé.</span>}</p>
        </div>
      )}

      {rapport.type === 'export' && (
        <div className="stack-sm">
          <p>Version lisible de toutes vos données : compte, profil, consentements, conversations, orientations, demandes d’ECG, ECG importés, résultats et journal.</p>
          <p className="small muted">Ce document peut contenir des informations personnelles : conservez-le en lieu sûr.</p>
        </div>
      )}

      <div className="alert alert-info" style={{ marginTop: 'var(--space-4)' }}><Icon name="info" /><p className="small" style={{ margin: 0 }}>Aperçu simplifié. CorIA n’est pas un dispositif médical : ces documents ne remplacent pas l’avis d’un médecin. Urgence : 190.</p></div>
    </article>
  )
}

export default function Rapports() {
  const [records, setRecords] = useState(null)
  const [tdb, setTdb] = useState(null)
  const [erreur, setErreur] = useState('')
  const [choisi, setChoisi] = useState(null)
  const [filtre, setFiltre] = useState('tout')
  const [enCours, setEnCours] = useState(null)

  useEffect(() => {
    api('/ecg/records').then(setRecords).catch((e) => setErreur(e.message))
    api('/history/dashboard').then(setTdb).catch(() => {})
  }, [])

  const rapports = records == null ? null : [
    { cle: 'consultation', type: 'consultation', titre: 'Préparer ma consultation', date: null, resume: 'Symptômes, orientations, derniers ECG et questions pour votre médecin.',
      statut: ['Prêt', 'badge-success'], chemin: '/reports/consultation.pdf', fichier: 'preparer_ma_consultation_coria.pdf', icone: 'stethoscope' },
    ...records.filter((r) => r.prediction_id).map((r) => ({
      cle: `p${r.prediction_id}`, type: 'resultat', prediction_id: r.prediction_id, titre: `Résultat ECG du ${dateCourte(r.created_at)}`, date: r.created_at,
      resume: resumeRecord(r), statut: [QUALITE[r.qc_statut] ?? r.qc_statut, r.qc_statut === 'ok' ? 'badge-success' : 'badge-warning'],
      chemin: `/reports/predictions/${r.prediction_id}.pdf`, fichier: `resultat_ecg_coria_${r.prediction_id}.pdf`, icone: 'pulse',
    })),
    { cle: 'export', type: 'export', titre: 'Export de toutes mes données', date: null, resume: 'Toutes vos données CorIA dans un seul document lisible.',
      statut: ['Prêt', 'badge-success'], chemin: '/reports/export.pdf', fichier: 'mes_donnees_coria.pdf', icone: 'download' },
  ]
  const liste = (rapports ?? []).filter((r) => filtre === 'tout' || r.type === filtre)
  const actif = (rapports ?? []).find((r) => r.cle === choisi) ?? liste[0] ?? null

  const pdf = async (r) => {
    setErreur(''); setEnCours(r.cle)
    try { await telecharger(r.chemin, r.fichier) } catch (e) { setErreur(e.message) } finally { setEnCours(null) }
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Rapports</h1>
          <p>Vos documents prêts à partager avec un professionnel de santé, en PDF.</p>
        </div>
        <Link className="btn btn-secondary" to="/espace/urgence"><Icon name="shield" /> Fiche d’urgence</Link>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="chips" role="group" aria-label="Filtrer les rapports">
        {Object.entries(FILTRES).map(([k, v]) => <button key={k} type="button" className="chip" aria-pressed={filtre === k} onClick={() => setFiltre(k)}>{v}</button>)}
      </div>

      <div className="report-grid">
        <section className="card" aria-labelledby="t-biblio">
          <div className="card-head"><h2 id="t-biblio"><span className="ico"><Icon name="report" size={20} /></span> Bibliothèque</h2><span className="small muted">{rapports ? `${liste.length} document${liste.length > 1 ? 's' : ''}` : ''}</span></div>
          {rapports == null ? (
            <div className="stack-sm" aria-hidden="true">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 72 }} />)}</div>
          ) : liste.length === 0 ? (
            <div className="empty">
              <span className="ico"><Icon name="pulse" size={28} /></span>
              <strong>Aucun résultat ECG</strong>
              <span>Importez un ECG : son compte rendu PDF apparaîtra ici.</span>
              <Link className="btn" to="/espace/ecg/import">Importer un ECG</Link>
            </div>
          ) : (
            <ul className="stack-sm" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {liste.map((r) => (
                <li key={r.cle} className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                  <button type="button" className="report-item" aria-pressed={actif?.cle === r.cle} onClick={() => setChoisi(r.cle)}>
                    <span className="ico" aria-hidden="true"><Icon name={r.icone} size={20} /></span>
                    <span className="txt">
                      <strong>{r.titre}</strong>
                      <span>{TYPES[r.type]}{r.date ? ` · ${quand(r.date)}` : ''}</span>
                      <span className="resume">{r.resume}</span>
                      <span className={`badge ${r.statut[1]}`}>{r.statut[0]}</span>
                    </span>
                  </button>
                  <button type="button" className="btn btn-ghost icon-btn" aria-label={`Télécharger le PDF : ${r.titre}`} onClick={() => pdf(r)} disabled={enCours === r.cle}>
                    <Icon name="download" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="stack" aria-labelledby="t-apercu">
          <div className="row between">
            <h2 id="t-apercu" style={{ margin: 0 }}>Aperçu</h2>
            {actif && (
              <button type="button" className="btn" onClick={() => pdf(actif)} disabled={enCours === actif.cle}>
                <Icon name="download" /> {enCours === actif.cle ? 'Préparation…' : 'Télécharger le PDF'}
              </button>
            )}
          </div>
          {actif ? <Apercu rapport={actif} tdb={tdb} /> : <div className="card empty"><span>Choisissez un document pour l’aperçu.</span></div>}
        </section>
      </div>
    </div>
  )
}
