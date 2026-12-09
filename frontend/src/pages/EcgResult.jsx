import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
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
const QC = { ok: 'Signal de bonne qualité', 'à vérifier': 'Qualité à vérifier', inexploitable: 'Signal inexploitable' }
const DRAPEAUX = { bruit: 'bruit', derive: 'dérive de la ligne de base', electrodes: 'électrodes (signal plat, saturé ou d’amplitude anormale)', non_fini: 'valeurs non lisibles' }

export function Jauge({ classe, proba, seuil, positif }) {
  return (
    <div className="gauge">
      <div className="row between">
        <span><strong>{NOMS_CLASSES[classe]}</strong> <span className="muted small">({classe})</span></span>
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

function Squelette() {
  return (
    <div className="result-grid" aria-hidden="true">
      <div className="card span-12"><div className="skeleton" style={{ height: 28, width: '40%' }} /><div className="skeleton" style={{ height: 60, marginTop: 16 }} /></div>
      <div className="card span-8"><div className="skeleton" style={{ height: 280 }} /></div>
      <div className="card span-4"><div className="skeleton" style={{ height: 280 }} /></div>
    </div>
  )
}

export default function EcgResult() {
  const { id } = useParams()
  const nav = useNavigate()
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
  const mesuresCles = r.mesures.filter((m) => ['fc_bpm', 'pr_ms', 'qrs_ms', 'qtc_bazett_ms', 'axe_qrs_deg'].includes(m.cle))

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <Link to="/espace/ecg" className="link-arrow small"><Icon name="arrowLeft" size={16} /> Analyse ECG</Link>
          <h1>Mon résultat ECG</h1>
          <p>Analysé le {dateLongue(p.created_at)} · modèle {p.modele}</p>
        </div>
        <div className="row">
          <button type="button" className="btn btn-secondary" onClick={() => nav('/espace/assistant', { state: { expliquer: true } })}><Icon name="sparkle" /> Expliquer avec CorIA</button>
          <Link className="btn btn-secondary hide-easy" to={`/espace/ecg/comparer?a=${p.ecg_record_id}`}><Icon name="compare" /> Comparer</Link>
          <button type="button" className="btn" onClick={pdf}><Icon name="download" /> PDF pour mon médecin</button>
        </div>
      </div>
      {erreur && <div className="alert alert-danger" role="alert"><Icon name="alert" /><p>{erreur}</p></div>}

      <div className="result-grid">
        {/* 1. Langage simple d'abord */}
        <section className="card result-hero span-12 reveal" aria-labelledby="resume" data-testid="resume-resultat">
          <span className={`status ${aVerifier ? 'verif' : 'ok'}`} aria-hidden="true"><Icon name={aVerifier ? 'alert' : 'checkCircle'} size={36} /></span>
          <div style={{ flex: 1, minWidth: 260 }}>
            <h2 id="resume" className="eyebrow" style={{ fontSize: 'var(--fs-xs)', margin: 0 }}>En bref</h2>
            <p style={{ fontSize: 'var(--fs-xl)', fontFamily: 'var(--font-display)', fontWeight: 700, lineHeight: 1.35, margin: '4px 0 var(--space-2)' }}>{r.message}</p>
            <span className={`badge ${aVerifier ? 'badge-warning' : 'badge-success'}`}>{aVerifier ? 'À vérifier avec un médecin' : 'Aucune anomalie majeure repérée'}</span>
          </div>
        </section>

        <section className="card span-12 reveal" style={{ '--d': 1 }} aria-labelledby="t-mesures">
          <div className="card-head"><h2 id="t-mesures"><span className="ico"><Icon name="ruler" size={20} /></span> Mesures calculées</h2><span className="small muted">Approximatives (±20 ms)</span></div>
          <div className="mesure-tiles">
            {mesuresCles.map((m) => (
              <div key={m.cle} className="mesure-tile">
                <span className="n">{m.nom}</span>
                <span className="v">{m.valeur != null ? <>{m.valeur_texte}<small> {m.unite}</small></> : <span aria-hidden="true">—</span>}</span>
                <span className={`badge ${m.etat === 'dans la plage' ? 'badge-success' : m.etat === 'non mesurable' ? '' : 'badge-warning'}`} style={{ justifySelf: 'start' }}>{m.etat === 'dans la plage' ? '✓ ' : m.etat === 'non mesurable' ? '' : '! '}{m.etat}</span>
              </div>
            ))}
          </div>
          <details className="disclosure" style={{ marginTop: 'var(--space-4)' }}>
            <summary>Toutes les mesures et leurs repères</summary>
            <TableMesures mesures={r.mesures} />
            <p className="small muted">{r.imprecision}</p>
          </details>
        </section>

        {/* 2. Résultats du modèle */}
        <section className="card span-7 reveal" style={{ '--d': 2 }} aria-labelledby="t-modele">
          <div className="card-head"><h2 id="t-modele"><span className="ico ico-solid"><Icon name="brain" size={20} /></span> Résultats du modèle</h2><span className="badge badge-info">{p.modele}</span></div>
          {r.classes.length === 0 ? (
            <p>Le modèle n’a repéré aucune des catégories d’anomalie qu’il connaît. Cela ne permet pas d’exclure un problème.</p>
          ) : r.classes.map((c) => (
            <article key={c.classe} className="card-accent stack-sm" style={{ padding: 'var(--space-3) var(--space-4)', marginBottom: 'var(--space-3)', borderRadius: 'var(--radius-sm)', background: 'var(--surface)' }}>
              <h3 style={{ margin: 0 }}>{c.nom}</h3>
              <p style={{ margin: 0 }}>{c.explication}</p>
              <p className="small" style={{ margin: 0 }}>Indicateur qualitatif du modèle : confiance <strong>{c.confiance}</strong>.</p>
              <p className="small" style={{ margin: 0 }}>Dérivations les plus influentes : {c.derivations.length ? c.derivations.join(', ') : expl.statut === 'pending' ? 'calcul en cours…' : 'non disponible'}</p>
              <ul className="small" style={{ margin: 0 }}>
                {c.mesures.map((m) => <li key={m.cle}><strong>{m.nom} :</strong> {m.valeur_texte} {m.valeur != null ? m.unite : ''} ({m.etat}, référence : {m.reference})</li>)}
              </ul>
            </article>
          ))}
          {r.classes.length > 0 && <p className="small muted">{r.mention_derivations}</p>}
          <details className="disclosure hide-easy">
            <summary>Sorties calibrées et seuils du modèle</summary>
            <div className="stack">
              {Object.keys(p.probabilites).map((c) => <Jauge key={c} classe={c} proba={p.probabilites[c]} seuil={p.seuils[c]} positif={p.positifs.includes(c)} />)}
              <p className="small muted">Ce sont des scores calibrés du modèle comparés à des seuils fixes, pas des probabilités d’avoir une maladie. Une catégorie est « positive » quand son score atteint le seuil.</p>
            </div>
          </details>
        </section>

        {/* 3. Qualité du signal */}
        <section className="card span-5 reveal" style={{ '--d': 3 }} aria-labelledby="t-qc">
          <div className="card-head"><h2 id="t-qc"><span className="ico"><Icon name="shieldCheck" size={20} /></span> Qualité du signal</h2></div>
          <div className={`alert ${r.qualite === 'ok' ? 'alert-success' : 'alert-warning'}`}><Icon name={r.qualite === 'ok' ? 'checkCircle' : 'alert'} /><p>{r.qualite_message}</p></div>
          <ul className="check-list" style={{ marginTop: 'var(--space-3)' }}>
            <li><Icon name="info" size={18} /> Statut : <strong>&nbsp;{QC[record?.qc?.statut ?? r.qualite] ?? record?.qc?.statut ?? r.qualite}</strong></li>
            <li><Icon name="info" size={18} /> Dérivations inexploitables : <strong>&nbsp;{record?.qc?.n_inexploitables ?? '—'}</strong> sur 12</li>
            {record?.qc?.drapeaux && Object.entries(record.qc.drapeaux).filter(([, v]) => v).map(([k]) => (
              <li key={k}><Icon name="alert" size={18} /> Signalement : {DRAPEAUX[k] ?? k}</li>
            ))}
          </ul>
        </section>

        {/* 4. Tracé et carte d'attribution */}
        <section className="card span-12 reveal" style={{ '--d': 4 }} aria-labelledby="trace">
          <div className="card-head">
            <h2 id="trace"><span className="ico"><Icon name="pulse" size={20} /></span> Mon tracé et les zones influentes</h2>
            {expl.statut === 'pending' && <span className="generating small" role="status"><span className="typing" aria-hidden="true"><span style={{ '--i': 0 }} /><span style={{ '--i': 1 }} /><span style={{ '--i': 2 }} /></span> Calcul de la carte d’attribution…</span>}
          </div>
          {expl.statut === 'error' && (
            <div className="alert alert-warning"><Icon name="alert" /><p>Les zones influentes n’ont pas pu être calculées. <button type="button" className="btn btn-ghost btn-sm" onClick={async () => { await api(`/ecg/predictions/${id}/explanation/retry`, { method: 'POST' }); setRelance((n) => n + 1) }}>Réessayer</button></p></div>
          )}
          {classesExpl.length > 1 && (
            <div className="chips" role="group" aria-label="Classe expliquée" style={{ marginBottom: 'var(--space-3)' }}>
              {classesExpl.map((c) => <button key={c.classe} type="button" className="chip" aria-pressed={choisie?.classe === c.classe} onClick={() => setClasseCarte(c.classe)}>{NOMS_CLASSES[c.classe]}</button>)}
            </div>
          )}
          {signal ? (
            <EcgViewer signal={signal.signal} leads={signal.leads} carte={choisie?.carte ?? null}
              ondes={expl.explication?.ondes ?? []} segments={choisie?.segments ?? []} />
          ) : <div className="skeleton" style={{ height: 420 }} role="status" aria-label="Chargement du tracé" />}
          {choisie?.segments?.length > 0 && (
            <details className="disclosure" style={{ marginTop: 'var(--space-3)' }}>
              <summary>Zones les plus influentes (texte)</summary>
              <ul>{choisie.segments.map((s, k) => <li key={k}>De {s.debut_s.toFixed(1)} à {s.fin_s.toFixed(1)} s{s.onde !== 'indéterminée' ? `, autour de l’onde ${s.onde}` : ''} : {Math.round(s.score * 100)} % de l’influence.</li>)}</ul>
              <p className="small">Influence numérique, pas une localisation médicale.</p>
            </details>
          )}
          <div className="hide-easy" style={{ marginTop: 'var(--space-3)' }}>
            {!vue3d ? (
              webglDisponible() && signal && <button type="button" className="btn btn-ghost" onClick={() => setVue3d(true)}><Icon name="cube" /> Vue holographique 3D (facultative)</button>
            ) : (
              <div className="stack-sm">
                <p className="small muted">Vue 3D facultative et illustrative des 12 dérivations. La vue 2D ci-dessus reste la référence.</p>
                <Suspense fallback={<div className="skeleton" style={{ height: 420 }} role="status" aria-label="Chargement de la vue 3D" />}><Ribbon3D signal={signal.signal} carte={choisie?.carte ?? null} /></Suspense>
              </div>
            )}
          </div>
        </section>

        {/* 5. Explication simplifiée */}
        <section className="card span-5 reveal" style={{ '--d': 5 }} aria-labelledby="t-simple">
          <div className="card-head"><h2 id="t-simple"><span className="ico"><Icon name="info" size={20} /></span> Ce que je fais maintenant</h2></div>
          <ol className="pipeline">
            <li data-etat="fait"><span className="dot" aria-hidden="true">1</span>Montrez ce résultat à votre médecin (PDF ci-dessus).</li>
            <li data-etat="fait"><span className="dot" aria-hidden="true">2</span>Demandez à CorIA de vous l’expliquer avec des mots simples.</li>
            <li data-etat="fait"><span className="dot" aria-hidden="true">3</span>Douleur dans la poitrine, malaise ou essoufflement : appelez le <a href="tel:190">190</a>.</li>
          </ol>
          <div className="alert alert-info" style={{ marginTop: 'var(--space-3)' }}><Icon name="info" /><p>{r.avertissement}</p></div>
        </section>

        {/* 6. Rapport patient rédigé par l'IA */}
        <section className="card span-7 reveal" style={{ '--d': 6 }} aria-labelledby="ia">
          <div className="card-head"><h2 id="ia"><span className="ico ico-solid"><Icon name="report" size={20} /></span> Rapport patient</h2></div>
          {!rapport?.rapport && (
            <>
              <p>CorIA peut rédiger une explication détaillée. Seul un résumé anonyme (sans nom ni signal) est envoyé au service Groq, avec votre accord.</p>
              {rapport?.erreur && <p className="muted small">Explication indisponible : {rapport.erreur}. Le résumé ci-dessus reste valable.</p>}
              <div className="row">
                <button type="button" className="btn btn-secondary" onClick={demanderRapport} disabled={enCours}>{enCours ? <><span className="typing" aria-hidden="true"><span style={{ '--i': 0 }} /><span style={{ '--i': 1 }} /><span style={{ '--i': 2 }} /></span> Rédaction…</> : <><Icon name="sparkle" /> Expliquer mes résultats avec l’IA</>}</button>
                <button type="button" className="btn btn-ghost" onClick={pdf}><Icon name="download" /> Télécharger le PDF</button>
              </div>
            </>
          )}
          {rapport?.rapport && (
            <div className="stack-sm">
              <div className="alert alert-warning"><Icon name="alert" /><p>Texte rédigé par une IA à partir des résultats du modèle. Brouillon non vérifié, à faire relire par un médecin.</p></div>
              {SECTIONS_IA.map(([k, titre]) => (
                <details key={k} className="disclosure" open={k === 'ce_que_dit_le_resultat'}>
                  <summary>{titre}</summary>
                  {Array.isArray(rapport.rapport[k]) ? <ul>{rapport.rapport[k].map((q) => <li key={q}>{q}</li>)}</ul> : <p>{rapport.rapport[k]}</p>}
                </details>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
