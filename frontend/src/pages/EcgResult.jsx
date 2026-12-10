import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import EcgViewer from '../components/EcgViewer.jsx'
import { peutAfficher3D } from '../components/HeroHeart.jsx'
import Icon from '../components/Icon.jsx'
import OndesCoeur from '../components/OndesCoeur.jsx'
import { usePrefs } from '../context/PrefsContext.jsx'
import { api, telecharger } from '../lib/api.js'
import { dateLongue, NOMS_CLASSES, pct } from '../lib/format.js'

const Ribbon3D = lazy(() => import('../components/Ribbon3D.jsx'))
const SECTIONS_IA = [
  ['ce_que_dit_le_resultat', 'Ce que dit le résultat'], ['presentation_maladie', 'Présentation'],
  ['mesures_expliquees', 'Mesures expliquées'], ['derivations_expliquees', 'Dérivations expliquées'],
  ['points_de_vigilance', 'Points de vigilance'], ['que_faire', 'Que faire'],
  ['questions_au_medecin', 'Questions à poser au médecin'], ['resume_medecin', 'Résumé pour le médecin'],
]
const QC = { ok: 'Signal de bonne qualité', 'à vérifier': 'Qualité à vérifier', inexploitable: 'Signal inexploitable' }
const MESSAGE_SANS_ANOMALIE = 'Le modèle connaît 5 grandes catégories et n’en a repéré aucune. Cela ne permet pas d’exclure un problème : montrez ce résultat à votre médecin.'
const DRAPEAUX = { bruit: 'bruit', derive: 'dérive de la ligne de base', electrodes: 'électrodes (signal plat, saturé ou d’amplitude anormale)', non_fini: 'valeurs non lisibles' }

export function Jauge({ classe, proba, seuil, positif }) {
  return (
    <div className="gauge">
      <div className="row between">
        <span><strong>{NOMS_CLASSES[classe] ?? classe}</strong></span>
        <span className="small num">{pct(proba)} · seuil {pct(seuil)} · <strong>{positif ? 'au-dessus du seuil' : 'sous le seuil'}</strong></span>
      </div>
      <div className="gauge-track" role="img" aria-label={`${NOMS_CLASSES[classe]} : sortie calibrée ${pct(proba)}, seuil ${pct(seuil)}, ${positif ? 'positif' : 'négatif'}`}>
        <div className="gauge-fill" data-positive={positif} style={{ width: `${Math.round(proba * 100)}%` }} />
        <div className="gauge-threshold" style={{ left: `${seuil * 100}%` }} title="Seuil" />
      </div>
    </div>
  )
}

export function TableMesures({ mesures }) {
  return (
    <div className="table-wrap">
      <table className="table t-mesures">
        <caption className="sr-only">Mesures ECG avec plages de référence</caption>
        <thead><tr><th scope="col">Mesure</th><th scope="col">Valeur</th><th scope="col">Référence adulte indicative</th><th scope="col">Statut</th></tr></thead>
        <tbody>
          {mesures.map((m) => (
            <tr key={m.cle}>
              <th scope="row">{m.nom}</th>
              <td>{m.valeur_texte} {m.valeur != null ? m.unite : ''}</td>
              <td>{m.reference}</td>
              <td>{m.etat === 'dans la plage' ? <span className="badge badge-success">✓ {m.etat}</span>
                : m.etat === 'non mesurable' ? <span className="badge">{m.etat}</span>
                  : <span className="badge badge-warning">! {m.etat}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Squelette() {
  return (
    <div className="result-grid" aria-hidden="true">
      <div className="card span-12"><div className="skeleton" style={{ height: 28, width: '40%' }} /><div className="skeleton" style={{ height: 60, marginTop: 16 }} /></div>
      <div className="card span-8"><div className="skeleton" style={{ height: 280 }} /></div>
      <div className="card span-4"><div className="skeleton" style={{ height: 280 }} /></div>
    </div>
  )
}

/** Tuile de mesure de la carte verdict (Fréquence, PR, QRS, QTc). */
function TuileMesure({ m, nom }) {
  const etat = m.etat === 'dans la plage' ? 'ok' : m.etat === 'non mesurable' ? 'nm' : 'alerte'
  return (
    <div className="tuile-mesure">
      <span className="n">{nom}</span>
      <span className="v">{m.valeur != null ? <>{m.valeur_texte} <small>{m.unite}</small></> : <span aria-hidden="true">—</span>}</span>
      <span className={`e ${etat}`}>{etat === 'ok' ? '✓ dans la plage' : etat === 'nm' ? 'non mesurable' : `! ${m.etat}`}</span>
    </div>
  )
}

export default function EcgResult() {
  const { id } = useParams()
  const nav = useNavigate()
  const { prefs } = usePrefs()
  const [p, setP] = useState(null)
  const [record, setRecord] = useState(null)
  const [signal, setSignal] = useState(null)
  const [expl, setExpl] = useState({ statut: 'pending', explication: null })
  const [rapport, setRapport] = useState(null)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [vue, setVue] = useState('2d')
  const [classeCarte, setClasseCarte] = useState(null)
  const [relance, setRelance] = useState(0)
  const [webgl] = useState(() => peutAfficher3D({ easy: false }))

  useEffect(() => {
    let actif = true
    ;(async () => {
      try {
        const pr = await api(`/ecg/predictions/${id}`)
        if (!actif) return
        setP(pr)
        setRapport(pr.rapport_llm)
        const [rec, sig] = await Promise.all([api(`/ecg/records/${pr.ecg_record_id}`), api(`/ecg/records/${pr.ecg_record_id}/signal`)])
        if (actif) { setRecord(rec); setSignal(sig) }
      } catch (e) { if (actif) setErreur(e.message) }
    })()
    return () => { actif = false }
  }, [id])

  useEffect(() => {
    if (!p) return undefined
    let minuterie
    const sonder = async () => {
      try {
        const e = await api(`/ecg/predictions/${id}/explanation`)
        setExpl(e)
        if (e.statut === 'pending') minuterie = setTimeout(sonder, 2000)
        else if (e.statut === 'done') setP(await api(`/ecg/predictions/${id}`)) // résumé enrichi des dérivations
      } catch { /* l'explication reste facultative */ }
    }
    sonder()
    return () => clearTimeout(minuterie)
  }, [p?.id, id, relance]) // eslint-disable-line react-hooks/exhaustive-deps

  // La vue 3D n'existe pas en Lecture facile ni sans WebGL : on revient au papier 2D
  const vue3dPossible = webgl && !prefs.easy && prefs.vues3d !== false
  useEffect(() => { if (!vue3dPossible) setVue('2d') }, [vue3dPossible])

  if (erreur && !p) return <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>
  if (!p) return <div role="status"><span className="sr-only">Chargement du résultat…</span><Squelette /></div>

  const r = p.resume
  const classesExpl = expl.explication?.classes ?? []
  const choisie = classesExpl.find((c) => c.classe === classeCarte) ?? classesExpl[0]
  const aVerifier = r.classes.length > 0 || r.qualite !== 'ok'
  const demanderRapport = async () => {
    setEnCours(true)
    setErreur('')
    try { setRapport(await api(`/ecg/predictions/${id}/rapport`, { method: 'POST' })) } catch (e) { setErreur(e.message) } finally { setEnCours(false) }
  }
  const pdf = () => telecharger(`/reports/predictions/${id}.pdf`, `resultat_ecg_coria_${id}.pdf`).catch((e) => setErreur(e.message))
  const mesure = (cle) => r.mesures.find((m) => m.cle === cle)
  const tuiles = [['fc_bpm', 'Fréquence'], ['pr_ms', 'PR'], ['qrs_ms', 'QRS'], ['qtc_bazett_ms', 'QTc']].map(([cle, nom]) => [mesure(cle), nom]).filter(([m]) => m)
  const fc = mesure('fc_bpm')?.valeur ?? null
  const qcd = record?.qc_derivations
  const qcPct = qcd ? Math.round((qcd.ok / qcd.total) * 100) : null
  const statutQc = record?.qc?.statut ?? r.qualite
  const titre = r.classes.length === 0
    ? (r.qualite === 'ok' ? 'Aucune anomalie repérée par le modèle' : 'Aucune anomalie repérée, signal à vérifier')
    : r.ambigu ? 'Résultat ambigu : avis médical nécessaire' : `À vérifier avec un médecin : ${r.classes.map((c) => c.nom).join(', ')}`
  const message = r.classes.length === 0 ? MESSAGE_SANS_ANOMALIE : r.message

  return (
    <div className="stack resultat">
      <div className="page-head">
        <div>
          <Link to="/espace/ecg" className="link-arrow small"><Icon name="arrowLeft" size={16} /> Mes examens</Link>
          <h1>Mon résultat ECG</h1>
          <p>Analysé le {dateLongue(p.created_at)}</p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={() => nav('/espace/assistant', { state: { expliquer: true } })}><Icon name="sparkle" /> Expliquer avec CorIA</button>
          <Link className="btn btn-secondary hide-easy" to={`/espace/ecg/comparer?a=${p.ecg_record_id}`}><Icon name="compare" /> Comparer</Link>
          <button type="button" className="btn" onClick={pdf}><Icon name="download" /> PDF pour mon médecin</button>
        </div>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="resultat-haut">
        <section className="card verdict" aria-labelledby="resume" data-testid="resume-resultat">
          <div className="verdict-tete">
            <span className={`verdict-ico ${aVerifier ? 'alerte' : 'ok'}`} aria-hidden="true"><Icon name={aVerifier ? 'alert' : 'check'} size={28} /></span>
            <div>
              <span className="eyebrow">En bref</span>
              <h2 id="resume">{titre}</h2>
              <p>{message}</p>
            </div>
          </div>
          <div className="tuiles-mesures">{tuiles.map(([m, nom]) => <TuileMesure key={m.cle} m={m} nom={nom} />)}</div>
          <div className="verdict-pastilles">
            <span className={`pastille ${statutQc === 'ok' ? 'ok' : 'alerte'}`}>{QC[statutQc] ?? statutQc}{qcPct != null && ` · ${qcPct} %`}</span>
            {qcd && <span className="pastille info">{qcd.ok} / {qcd.total} dérivations sans défaut</span>}
            <span className="pastille neutre">Mesures approximatives (± 20 ms)</span>
          </div>
          {record?.qc?.drapeaux && Object.entries(record.qc.drapeaux).some(([, v]) => v) && (
            <p className="small verdict-drapeaux"><Icon name="alert" size={16} /> Signalé au contrôle qualité : {Object.entries(record.qc.drapeaux).filter(([, v]) => v).map(([k]) => DRAPEAUX[k] ?? k).join(', ')}.</p>
          )}
        </section>
        <OndesCoeur bpm={fc} />
      </div>

      {r.classes.length > 0 && (
        <section className="card" aria-labelledby="t-modele">
          <div className="card-titre"><h2 id="t-modele">Ce que le modèle a repéré</h2></div>
          {r.classes.map((c) => (
            <article key={c.classe} className="classe-reperee">
              <h3>{c.nom}</h3>
              <p>{c.explication}</p>
              <p className="small">Indicateur qualitatif du modèle : confiance <strong>{c.confiance}</strong>.</p>
              <p className="small">Dérivations les plus influentes : {c.derivations.length ? c.derivations.join(', ') : expl.statut === 'pending' ? 'calcul en cours…' : 'non disponible'}</p>
              <ul className="small">
                {c.mesures.map((m) => <li key={m.cle}><strong>{m.nom} :</strong> {m.valeur_texte} {m.valeur != null ? m.unite : ''} ({m.etat}, référence : {m.reference})</li>)}
              </ul>
            </article>
          ))}
          <p className="small muted" style={{ margin: 0 }}>{r.mention_derivations}</p>
        </section>
      )}

      <section className="card trace-carte" aria-labelledby="trace">
        <div className="card-titre">
          <h2 id="trace">Mon tracé et les zones influentes</h2>
          <div className="bascule-vue" role="group" aria-label="Vue du tracé">
            <button type="button" aria-pressed={vue === '2d'} onClick={() => setVue('2d')}>Papier 2D</button>
            <button type="button" aria-pressed={vue === '3d'} onClick={() => setVue('3d')} disabled={!vue3dPossible || !signal}
              title={!vue3dPossible ? (prefs.easy ? 'Indisponible en Lecture facile' : prefs.vues3d === false ? 'Vues en 3D désactivées dans Paramètres' : 'Votre appareil n’affiche pas la 3D') : undefined}>Relief 3D</button>
          </div>
        </div>
        {expl.statut === 'pending' && <span className="generating small" role="status"><span className="typing" aria-hidden="true"><span style={{ '--i': 0 }} /><span style={{ '--i': 1 }} /><span style={{ '--i': 2 }} /></span> Calcul de la carte d’attribution…</span>}
        {expl.statut === 'error' && (
          <div className="alert alert-warning"><Icon name="alert" /><p>Les zones influentes n’ont pas pu être calculées. <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await api(`/ecg/predictions/${id}/explanation/retry`, { method: 'POST' }); setRelance((n) => n + 1) }}>Réessayer</button></p></div>
        )}
        {classesExpl.length > 1 && (
          <div className="chips" role="group" aria-label="Classe expliquée">
            {classesExpl.map((c) => <button key={c.classe} type="button" className="chip" aria-pressed={choisie?.classe === c.classe} onClick={() => setClasseCarte(c.classe)}>{NOMS_CLASSES[c.classe]}</button>)}
          </div>
        )}
        {!signal ? <div className="skeleton" style={{ height: 420 }} role="status" aria-label="Chargement du tracé" />
          : vue === '2d' ? (
            <EcgViewer signal={signal.signal} leads={signal.leads} carte={choisie?.carte ?? null}
              ondes={expl.explication?.ondes ?? []} segments={choisie?.segments ?? []} />
          ) : (
            <div className="stack-sm">
              <Suspense fallback={<div className="skeleton" style={{ height: 420 }} role="status" aria-label="Chargement de la vue 3D" />}><Ribbon3D signal={signal.signal} carte={choisie?.carte ?? null} /></Suspense>
              <p className="small muted" style={{ margin: 0 }}>Vue en relief illustrative des 12 dérivations. Le papier 2D reste la référence.</p>
            </div>
          )}
        <p className="small muted" style={{ margin: 0 }}>Zone orangée : partie du tracé qui a le plus influencé le modèle. C’est une influence numérique, pas une localisation médicale.</p>
        {choisie?.segments?.length > 0 && (
          <details className="disclosure">
            <summary>Zones les plus influentes (texte)</summary>
            <ul>{choisie.segments.map((s, k) => <li key={k}>De {s.debut_s.toFixed(1)} à {s.fin_s.toFixed(1)} s{s.onde !== 'indéterminée' ? `, autour de l’onde ${s.onde}` : ''} : {Math.round(s.score * 100)} % de l’influence.</li>)}</ul>
          </details>
        )}
      </section>

      <div className="resultat-bas">
        <section className="card" aria-labelledby="t-mesures">
          <div className="card-titre"><h2 id="t-mesures">Toutes les mesures</h2></div>
          <TableMesures mesures={r.mesures} />
          <p className="small muted" style={{ margin: 0 }}>{r.imprecision}</p>
          <details className="disclosure details-techniques">
            <summary>Détails techniques pour votre médecin</summary>
            <p>Modèle {p.modele}{p.modele_version ? ` (version ${p.modele_version})` : ''}, 12 dérivations ramenées à 100 Hz, sorties calibrées comparées à des seuils fixes.</p>
            <div className="stack">
              {Object.keys(p.probabilites).map((c) => <Jauge key={c} classe={c} proba={p.probabilites[c]} seuil={p.seuils[c]} positif={p.positifs.includes(c)} />)}
            </div>
            <p className="small muted">Ce sont des scores calibrés du modèle comparés à des seuils fixes, pas des probabilités d’avoir une maladie. Une catégorie est « positive » quand son score atteint le seuil.</p>
          </details>
        </section>

        <section className="card" aria-labelledby="t-maintenant">
          <div className="card-titre"><h2 id="t-maintenant">Ce que je fais maintenant</h2></div>
          <ol className="etapes-maintenant">
            <li><span className="num" aria-hidden="true">1</span><span>Je montre ce résultat à mon médecin, avec le PDF.</span></li>
            <li><span className="num" aria-hidden="true">2</span><span>Je demande à CorIA de m’expliquer les termes avec des mots simples.</span></li>
            <li className="urgence"><span className="num" aria-hidden="true">3</span>
              <span>Douleur dans la poitrine, malaise ou essoufflement : <a href="tel:190">j’appelle le 190</a>.</span></li>
          </ol>
          <p className="small muted" style={{ margin: 0 }}>{r.avertissement}</p>
        </section>
      </div>

      <section className="card" aria-labelledby="ia">
        <div className="card-titre"><h2 id="ia">Rapport patient</h2></div>
        {!rapport?.rapport && (
          <>
            <p style={{ margin: 0 }}>CorIA peut rédiger une explication détaillée. Seul un résumé anonyme (sans nom ni signal) est envoyé au service Groq, avec votre accord.</p>
            {rapport?.erreur && <p className="muted small" style={{ margin: 0 }}>Explication indisponible : {rapport.erreur}. Le résumé ci-dessus reste valable.</p>}
            <div className="row">
              <button type="button" className="btn btn-secondary" onClick={demanderRapport} disabled={enCours}>{enCours ? <><span className="typing" aria-hidden="true"><span style={{ '--i': 0 }} /><span style={{ '--i': 1 }} /><span style={{ '--i': 2 }} /></span> Rédaction…</> : <><Icon name="sparkle" /> Expliquer mes résultats avec l’IA</>}</button>
              <button type="button" className="btn btn-ghost" onClick={pdf}><Icon name="download" /> Télécharger le PDF</button>
            </div>
          </>
        )}
        {rapport?.rapport && (
          <div className="stack-sm">
            <div className="alert alert-warning"><Icon name="alert" /><p>Texte rédigé par une IA à partir des résultats du modèle. Brouillon non vérifié, à faire relire par un médecin.</p></div>
            {SECTIONS_IA.map(([k, titreSection]) => (
              <details key={k} className="disclosure" open={k === 'ce_que_dit_le_resultat'}>
                <summary>{titreSection}</summary>
                {Array.isArray(rapport.rapport[k]) ? <ul>{rapport.rapport[k].map((q) => <li key={q}>{q}</li>)}</ul> : <p>{rapport.rapport[k]}</p>}
              </details>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
