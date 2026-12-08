import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EcgViewer from '../components/EcgViewer.jsx'
import { webglDisponible } from '../components/HeroHeart.jsx'
import Icon from '../components/Icon.jsx'
import { api, telecharger } from '../lib/api.js'
import { dateLongue, NOMS_CLASSES, pct } from '../lib/format.js'

const Ribbon3D = lazy(() => import('../components/Ribbon3D.jsx'))
const SECTIONS_IA = [
  ['ce_que_dit_le_resultat', 'Ce que dit le résultat'], ['presentation_maladie', 'Présentation'],
  ['mesures_expliquees', 'Mesures expliquées'], ['derivations_expliquees', 'Dérivations expliquées'],
  ['points_de_vigilance', 'Points de vigilance'], ['que_faire', 'Que faire'],
  ['questions_au_medecin', 'Questions à poser au médecin'], ['resume_medecin', 'Résumé pour le médecin'],
]

export function Jauge({ classe, proba, seuil, positif }) {
  return (
    <div className="gauge">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span><strong>{NOMS_CLASSES[classe]}</strong> ({classe})</span>
        <span>{pct(proba)} · seuil {pct(seuil)} · <strong>{positif ? 'au-dessus du seuil' : 'sous le seuil'}</strong></span>
      </div>
      <div className="gauge-track" role="img" aria-label={`${NOMS_CLASSES[classe]} : probabilité calibrée ${pct(proba)}, seuil ${pct(seuil)}, ${positif ? 'positif' : 'négatif'}`}>
        <div className="gauge-fill" data-positive={positif} style={{ width: `${Math.round(proba * 100)}%` }} />
        <div className="gauge-threshold" style={{ left: `${seuil * 100}%` }} title="Seuil" />
      </div>
    </div>
  )
}

export function TableMesures({ mesures }) {
  return (
    <div className="table-wrap">
      <table className="table">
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

export default function EcgResult() {
  const { id } = useParams()
  const [p, setP] = useState(null)
  const [record, setRecord] = useState(null)
  const [signal, setSignal] = useState(null)
  const [expl, setExpl] = useState({ statut: 'pending', explication: null })
  const [rapport, setRapport] = useState(null)
  const [erreur, setErreur] = useState('')
  const [enCours, setEnCours] = useState(false)
  const [vue3d, setVue3d] = useState(false)
  const [classeCarte, setClasseCarte] = useState(null)
  const [relance, setRelance] = useState(0)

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

  if (erreur) return <div className="container page"><div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div></div>
  if (!p) return <div className="container page" role="status">Chargement du résultat…</div>

  const r = p.resume
  const classesExpl = expl.explication?.classes ?? []
  const choisie = classesExpl.find((c) => c.classe === classeCarte) ?? classesExpl[0]
  const demanderRapport = async () => {
    setEnCours(true)
    setErreur('')
    try { setRapport(await api(`/ecg/predictions/${id}/rapport`, { method: 'POST' })) } catch (e) { setErreur(e.message) } finally { setEnCours(false) }
  }

  return (
    <div className="container page stack">
      <div className="page-head">
        <div>
          <h1>Mon résultat ECG</h1>
          <p>Analysé le {dateLongue(p.created_at)} · modèle {p.modele}</p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={() => telecharger(`/reports/predictions/${id}.pdf`, `resultat_ecg_coria_${id}.pdf`).catch((e) => setErreur(e.message))}>
            <Icon name="download" /> PDF pour mon médecin
          </button>
          <Link className="btn btn-secondary hide-easy" to={`/espace/ecg/comparer?a=${p.ecg_record_id}`}><Icon name="compare" /> Comparer</Link>
        </div>
      </div>

      {/* 1. Langage simple d'abord */}
      <section className="card stack" aria-labelledby="resume" data-testid="resume-resultat">
        <h2 id="resume">En bref</h2>
        <div className={`alert ${r.qualite === 'ok' ? 'alert-success' : 'alert-warning'}`}><Icon name={r.qualite === 'ok' ? 'check' : 'alert'} /><p>{r.qualite_message}</p></div>
        <p style={{ fontSize: 'var(--fs-lg)' }}><strong>{r.message}</strong></p>
        {r.classes.map((c) => (
          <article key={c.classe} className="card card-accent stack" style={{ boxShadow: 'none' }}>
            <h3 style={{ margin: 0 }}>{c.nom}</h3>
            <p style={{ margin: 0 }}>{c.explication}</p>
            <p className="small" style={{ margin: 0 }}>Indicateur qualitatif du modèle : confiance <strong>{c.confiance}</strong>.</p>
            <p className="small" style={{ margin: 0 }}>Dérivations les plus influentes : {c.derivations.length ? c.derivations.join(', ') : expl.statut === 'pending' ? 'calcul en cours…' : 'non disponible'}</p>
            <ul className="small" style={{ margin: 0 }}>
              {c.mesures.map((m) => <li key={m.cle}><strong>{m.nom} :</strong> {m.valeur_texte} {m.valeur != null ? m.unite : ''} — {m.etat} (référence : {m.reference})</li>)}
            </ul>
          </article>
        ))}
        {r.classes.length > 0 && <p className="small muted">{r.mention_derivations}</p>}
        <div className="alert alert-info"><Icon name="info" /><p>{r.avertissement}</p></div>
        <div className="row">
          <Link className="btn btn-secondary" to="/espace/assistant">Demander à CorIA de m’expliquer</Link>
        </div>
      </section>

      {/* 2. Visualiseur */}
      <section className="stack" aria-labelledby="trace">
        <h2 id="trace">Mon tracé</h2>
        {expl.statut === 'pending' && <p role="status" className="muted">Calcul des zones qui ont influencé le modèle… (quelques secondes)</p>}
        {expl.statut === 'error' && (
          <div className="alert alert-warning"><Icon name="alert" /><p>Les zones influentes n’ont pas pu être calculées. <button type="button" className="btn btn-ghost" onClick={async () => { await api(`/ecg/predictions/${id}/explanation/retry`, { method: 'POST' }); setRelance((n) => n + 1) }}>Réessayer</button></p></div>
        )}
        {classesExpl.length > 1 && (
          <div className="row" role="group" aria-label="Classe expliquée">
            {classesExpl.map((c) => <button key={c.classe} type="button" className="chip" aria-pressed={choisie?.classe === c.classe} onClick={() => setClasseCarte(c.classe)}>{NOMS_CLASSES[c.classe]}</button>)}
          </div>
        )}
        {signal ? (
          <EcgViewer signal={signal.signal} leads={signal.leads} carte={choisie?.carte ?? null}
            ondes={expl.explication?.ondes ?? []} segments={choisie?.segments ?? []} />
        ) : <p role="status">Chargement du tracé…</p>}
        {choisie?.segments?.length > 0 && (
          <details className="disclosure">
            <summary>Zones les plus influentes (texte)</summary>
            <ul>{choisie.segments.map((s, k) => <li key={k}>De {s.debut_s.toFixed(1)} à {s.fin_s.toFixed(1)} s{s.onde !== 'indéterminée' ? `, autour de l’onde ${s.onde}` : ''} : {Math.round(s.score * 100)} % de l’influence.</li>)}</ul>
            <p className="small">Influence numérique, pas une localisation médicale.</p>
          </details>
        )}
        <div className="hide-easy">
          {!vue3d ? (
            webglDisponible() && signal && <button type="button" className="btn btn-ghost" onClick={() => setVue3d(true)}><Icon name="cube" /> Afficher la vue 3D (facultative)</button>
          ) : (
            <div className="stack">
              <p className="small muted">Vue 3D facultative et illustrative. La vue 2D ci-dessus reste la référence.</p>
              <Suspense fallback={<p role="status">Chargement de la vue 3D…</p>}><Ribbon3D signal={signal.signal} carte={choisie?.carte ?? null} /></Suspense>
            </div>
          )}
        </div>
      </section>

      {/* 3. Détails repliables */}
      <section className="stack hide-easy" aria-labelledby="details">
        <h2 id="details">Détails</h2>
        <details className="disclosure">
          <summary>Probabilités calibrées et seuils</summary>
          <div className="stack">
            {Object.keys(p.probabilites).map((c) => <Jauge key={c} classe={c} proba={p.probabilites[c]} seuil={p.seuils[c]} positif={p.positifs.includes(c)} />)}
            <p className="small muted">Une classe est « positive » quand sa probabilité calibrée atteint le seuil fixé pour le modèle. Ces seuils ne sont pas modifiables.</p>
          </div>
        </details>
        <details className="disclosure">
          <summary>Mesures (FC, PR, QRS, QTc, axe)</summary>
          <TableMesures mesures={r.mesures} />
          <p className="small muted">{r.imprecision}</p>
        </details>
        <details className="disclosure">
          <summary>Qualité du signal</summary>
          <p>Statut : <strong>{record?.qc?.statut ?? r.qualite}</strong>. Dérivations inexploitables : {record?.qc?.n_inexploitables ?? '—'}.</p>
          {record?.qc?.drapeaux?.length > 0 && <p>Signalements : {record.qc.drapeaux.join(', ')}.</p>}
        </details>
      </section>

      {/* 4. Explication rédigée par l'IA */}
      <section className="card stack" aria-labelledby="ia">
        <h2 id="ia">Explication rédigée par l’IA</h2>
        {!rapport?.rapport && (
          <>
            <p>CorIA peut rédiger une explication détaillée. Seul un résumé anonyme (sans nom ni signal) est envoyé au service Groq, avec votre accord.</p>
            {rapport?.erreur && <p className="muted small">Explication indisponible : {rapport.erreur}. Le résumé ci-dessus reste valable.</p>}
            <div><button type="button" className="btn btn-secondary" onClick={demanderRapport} disabled={enCours}>{enCours ? 'Rédaction…' : 'Expliquer mes résultats avec l’IA'}</button></div>
          </>
        )}
        {rapport?.rapport && (
          <>
            <div className="alert alert-warning"><Icon name="alert" /><p>Texte rédigé par une IA à partir des résultats du modèle. Brouillon non vérifié, à faire relire par un médecin.</p></div>
            {SECTIONS_IA.map(([k, titre]) => (
              <details key={k} className="disclosure" open={k === 'ce_que_dit_le_resultat'}>
                <summary>{titre}</summary>
                {Array.isArray(rapport.rapport[k]) ? <ul>{rapport.rapport[k].map((q) => <li key={q}>{q}</li>)}</ul> : <p>{rapport.rapport[k]}</p>}
              </details>
            ))}
          </>
        )}
      </section>
    </div>
  )
}
