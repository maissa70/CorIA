import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import CoriaAvatar from '../components/CoriaAvatar.jsx'
import Icon from '../components/Icon.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { envoyerAvecProgression } from '../lib/api.js'
import { ACCEPT, lireFichierEcg, MAX_MO, verifierFichiers } from '../lib/ecgFile.js'

const ETAPES = ['Déposer le fichier', 'Vérifier les réglages', 'Résultat']
const SOURCE_FS = {
  temps: (l) => `Détectée automatiquement : colonne « temps » du fichier, ${l.points.toLocaleString('fr-FR')} points`,
  entete: (l) => `Lue dans l’en-tête WFDB : ${l.points != null ? `${l.points.toLocaleString('fr-FR')} points` : 'fréquence du fichier'}`,
  estimee: (l) => `Estimée : ${l.points.toLocaleString('fr-FR')} points, en supposant un enregistrement standard de 10 s. Corrigez si besoin.`,
}

/** Aperçu de la dérivation II, dessiné à partir du fichier lui-même. */
function ApercuTrace({ valeurs }) {
  if (!valeurs?.length) return null
  let lo = Infinity, hi = -Infinity
  for (const v of valeurs) { if (v < lo) lo = v; if (v > hi) hi = v }
  const k = 60 / (hi - lo || 1)
  const d = valeurs.map((v, i) => `${i ? 'L' : 'M'}${((i / (valeurs.length - 1)) * 600).toFixed(1)} ${(65 - (v - lo) * k).toFixed(1)}`).join(' ')
  return <svg viewBox="0 0 600 70" preserveAspectRatio="none" aria-hidden="true"><path d={d} vectorEffect="non-scaling-stroke" /></svg>
}

/** Colonne d'aide bleu nuit (maquette) : carte flottante en 3D et conseils. */
function AideFichier() {
  return (
    <aside className="aide-fichier" aria-labelledby="t-aide">
      <div className="carte-3d" aria-hidden="true">
        <div className="face" />
        <div className="cadre"><svg viewBox="0 0 230 80"><path d="M0 46 H60 L68 46 L74 30 L82 66 L90 10 L98 56 L104 46 H230" /></svg></div>
        <div className="dos" />
      </div>
      <h2 id="t-aide">Où trouver mon fichier ?</h2>
      <ul>
        <li>Demandez l’export numérique au centre d’examen (pas une photo ni un PDF).</li>
        <li>WFDB : déposez les deux fichiers .hea et .dat ensemble.</li>
        <li>Un signal trop bruité n’est jamais interprété.</li>
      </ul>
    </aside>
  )
}

/** Étapes réellement exécutées par le serveur, dans l'ordre (voir backend/app/routers/ecg.py, /upload). */
const pipeline = (modele) => [
  'Envoi sécurisé du fichier',
  'Validation du format (CSV, WFDB ou NPY)',
  'Contrôle de la qualité du signal',
  'Préparation des données (12 dérivations, 100 Hz)',
  `Analyse par le modèle ${modele}`,
  'Calcul des mesures et rédaction du résumé',
]

function Analyse({ modele, envoi }) {
  const etapes = pipeline(modele)
  // L'envoi a une vraie progression ; les étapes serveur avancent ensuite de façon indicative
  // et la dernière reste « en cours » jusqu'à la réponse réelle.
  const [courante, setCourante] = useState(0)
  useEffect(() => {
    if (envoi < 1) { setCourante(0); return undefined }
    setCourante(1)
    const id = setInterval(() => setCourante((c) => Math.min(etapes.length - 1, c + 1)), 900)
    return () => clearInterval(id)
  }, [envoi >= 1]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="card stack" aria-labelledby="analyse-titre">
      <div className="row" style={{ gap: 'var(--space-4)', flexWrap: 'nowrap' }}>
        <CoriaAvatar taille={56} etat="ecrit" className="hide-easy" />
        <div style={{ flex: 1 }}>
          <h2 id="analyse-titre" style={{ margin: 0, fontSize: 'var(--fs-xl)' }}>Analyse en cours</h2>
          <p className="small muted" style={{ margin: 0 }}>CorIA prépare votre résultat : cela prend quelques secondes.</p>
        </div>
        <span className="badge badge-info badge-live">{modele}</span>
      </div>
      <div className="scan" aria-hidden="true">
        <svg viewBox="0 0 600 90" preserveAspectRatio="none"><path d="M0 50h80l10-14 10 14h16l8 12 12-50 12 62 8-22h22q12-22 24 0h60l10-14 10 14h16l8 12 12-50 12 62 8-22h22q12-22 24 0h120" pathLength="1000" /></svg>
      </div>
      <div className="progress" role="progressbar" aria-label="Envoi du fichier" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(envoi * 100)}>
        <span style={{ width: `${Math.max(4, envoi * 100)}%` }} />
      </div>
      <ol className="pipeline" aria-live="polite">
        {etapes.map((e, i) => {
          const etat = i < courante ? 'fait' : i === courante ? 'en_cours' : 'attente'
          return (
            <li key={e} data-etat={etat}>
              <span className="dot" aria-hidden="true">{etat === 'fait' ? '✓' : etat === 'en_cours' ? '' : i + 1}</span>
              <span>{e}{i === 0 && envoi < 1 ? ` · ${Math.round(envoi * 100)} %` : ''}</span>
              <span className="sr-only">{etat === 'fait' ? ' (terminé)' : etat === 'en_cours' ? ' (en cours)' : ' (à venir)'}</span>
            </li>
          )
        })}
      </ol>
      <p className="small muted" style={{ margin: 0 }}>Ces étapes sont celles du vrai traitement ; leur rythme d’affichage est indicatif. Le résultat s’ouvre dès la fin réelle de l’analyse. La carte des zones influentes est ensuite calculée en arrière-plan.</p>
    </section>
  )
}

export default function EcgImport() {
  const { setDemande } = useAuth()
  const nav = useNavigate()
  const [etape, setEtape] = useState(0)
  const [fichiers, setFichiers] = useState([])
  const [format, setFormat] = useState(null)
  const [erreur, setErreur] = useState('')
  const [survol, setSurvol] = useState(false)
  const [fs, setFs] = useState(100)
  const [unite, setUnite] = useState('mV')
  const [modele, setModele] = useState('ResNet1D')
  const [envoi, setEnvoi] = useState(false)
  const [progression, setProgression] = useState(0)
  const [inexploitable, setInexploitable] = useState(null)
  const [lecture, setLecture] = useState(null)
  const input = useRef(null)

  // Lecture du fichier choisi : fréquence (avec sa source), unité probable et aperçu
  useEffect(() => {
    setLecture(null)
    if (!fichiers.length || !format) return undefined
    let actif = true
    lireFichierEcg(fichiers, format).then((l) => {
      if (!actif || !l) return
      setLecture(l)
      if (l.fs) setFs(l.fs)
      if (l.unite) setUnite(l.unite.unite)
    })
    return () => { actif = false }
  }, [fichiers, format])

  const choisir = (liste) => {
    const r = verifierFichiers(liste)
    setErreur(r.ok ? '' : r.erreur)
    setFichiers(r.ok ? Array.from(liste) : [])
    setFormat(r.ok ? r.format : null)
    if (r.ok) setEtape(1)
  }

  const analyser = async () => {
    setErreur('')
    setEnvoi(true)
    setProgression(0)
    const form = new FormData()
    fichiers.forEach((f) => form.append('fichiers', f))
    form.append('fs', String(fs))
    form.append('unite', unite)
    form.append('modele', modele)
    try {
      const r = await envoyerAvecProgression('/ecg/upload', form, setProgression)
      setDemande(r.demande_ecg && r.demande_ecg.statut === 'en_attente' ? r.demande_ecg : null)
      setEtape(2)
      if (r.inexploitable) setInexploitable(r)
      else nav(`/espace/ecg/${r.prediction.id}`, { state: { nouveau: true } })
    } catch (e) {
      setErreur(e.message)
    } finally {
      setEnvoi(false)
    }
  }

  const recommencer = () => { setEtape(0); setFichiers([]); setInexploitable(null); setErreur('') }
  const taille = fichiers.reduce((s, f) => s + f.size, 0)

  return (
    <div className="stack import3">
      <PendingEcgCard compact />
      <div className="page-head">
        <div>
          <Link to="/espace/ecg" className="link-arrow small"><Icon name="arrowLeft" size={16} /> Analyse ECG</Link>
          <h1>Importer mon ECG</h1>
          <p>Un ECG numérique 12 dérivations : CSV, WFDB (.hea + .dat) ou NPY, {MAX_MO} Mo maximum.</p>
        </div>
      </div>
      <ol className="stepper" aria-label="Étapes">
        {ETAPES.map((e, i) => (
          <li key={e} aria-current={i === etape ? 'step' : undefined} data-done={i < etape}>
            <span className="num" aria-hidden="true">{i < etape ? '✓' : i + 1}</span>{i < etape && i === 0 ? 'Fichier déposé' : e}
            {i < etape && <span className="sr-only"> (terminé)</span>}
          </li>
        ))}
      </ol>
      {erreur && <div className="alert alert-danger" role="alert" data-testid="erreur-import"><Icon name="alert" /><p>{erreur}</p></div>}

      {etape === 0 && (
        <div className="import3-grille">
        <section className="stack" aria-labelledby="e1">
          <h2 id="e1" className="sr-only">1. Déposez votre fichier ECG</h2>
          <div className="dropzone" data-over={survol}
            onDragOver={(e) => { e.preventDefault(); setSurvol(true) }} onDragLeave={() => setSurvol(false)}
            onDrop={(e) => { e.preventDefault(); setSurvol(false); choisir(e.dataTransfer.files) }}
            onClick={() => input.current?.click()}>
            <div className="drop-icon" aria-hidden="true"><Icon name="pulse" size={48} strokeWidth={2.2} /></div>
            <p style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--fs-xl)', margin: '0 0 var(--space-2)' }}>Importez votre ECG</p>
            <p className="muted">Glissez votre fichier ici, ou</p>
            <button type="button" className="btn btn-lg" onClick={(e) => { e.stopPropagation(); input.current?.click() }}><Icon name="upload" /> Choisir un fichier</button>
            <ul className="formats" aria-label="Formats acceptés" style={{ listStyle: 'none', padding: 0 }}>
              <li className="badge badge-info">CSV</li><li className="badge badge-info">WFDB (.hea + .dat)</li><li className="badge badge-info">NPY</li><li className="badge">{MAX_MO} Mo maximum</li>
            </ul>
            <label htmlFor="fichier-ecg" className="sr-only">Fichier ECG (CSV, NPY, ou .hea et .dat)</label>
            <input id="fichier-ecg" ref={input} type="file" accept={ACCEPT} multiple hidden data-testid="input-ecg"
              onChange={(e) => { choisir(e.target.files); e.target.value = '' }} />
          </div>
          <details className="disclosure hide-easy">
            <summary>Comment obtenir mon fichier ? Aide sur les formats</summary>
            <ul>
              <li><strong>CSV</strong> : une colonne par dérivation (I, II, III, aVR, aVL, aVF, V1 à V6), une ligne par mesure, au moins 10 secondes. Une colonne « temps » en secondes est acceptée.</li>
              <li><strong>WFDB</strong> : deux fichiers du même nom, <code>.hea</code> (en-tête) et <code>.dat</code> (signal). Sélectionnez-les ensemble.</li>
              <li><strong>NPY</strong> : tableau NumPy 12 × N, dans l’ordre standard des dérivations.</li>
              <li>Les photos, scans, PDF ou documents ne sont pas acceptés : demandez le <strong>fichier numérique</strong> au centre où vous avez fait l’examen.</li>
            </ul>
            <a className="btn btn-secondary" href="/api/ecg/template.csv" download><Icon name="download" /> Télécharger un CSV modèle</a>
          </details>
        </section>
        <AideFichier />
        </div>
      )}

      {etape === 1 && !envoi && (
        <div className="import3-grille">
          <section className="card reglages" aria-labelledby="e2">
            <h2 id="e2">2. Vérifiez les réglages</h2>
            <div className="fichier-valide">
              <span className="type" aria-hidden="true">{format === 'wfdb' ? 'WFDB' : format.toUpperCase()}</span>
              <span className="txt">
                <strong>{fichiers.map((f) => f.name).join(' + ')}</strong>
                <span>{(taille / 1024).toFixed(0)} Ko{lecture?.derivations ? ` · ${lecture.derivations} dérivations` : ''}{lecture?.points ? ` · ${lecture.points.toLocaleString('fr-FR')} points` : ''}</span>
              </span>
              <span className="pastille ok"><Icon name="check" size={14} /> Valide</span>
            </div>
            {format === 'wfdb' ? (
              <p className="alert alert-info" style={{ margin: 0 }}><Icon name="info" /> La fréquence ({lecture?.fs ? `${lecture.fs} Hz` : 'du fichier'}) et l’unité sont lues dans l’en-tête WFDB.</p>
            ) : (
              <div className="reglages-champs">
                <div className="field">
                  <label htmlFor="fs">Fréquence d’échantillonnage</label>
                  <div className="champ-unite"><input id="fs" type="number" min={50} max={5000} value={fs} aria-describedby="fs-hint" onChange={(e) => setFs(Number(e.target.value))} /><span>Hz</span></div>
                  <span className={`hint ${lecture?.source === 'temps' ? 'detecte' : ''}`} id="fs-hint">
                    {lecture?.source ? SOURCE_FS[lecture.source](lecture) : 'Souvent 100, 250 ou 500 Hz. Ignorée si votre CSV contient une colonne « temps ».'}
                  </span>
                </div>
                <fieldset>
                  <legend>Unité du signal</legend>
                  <div className="bascule-vue" role="group" aria-label="Unité du signal">
                    {['mV', 'µV'].map((u) => <button key={u} type="button" aria-pressed={unite === u} onClick={() => setUnite(u)}>{u}</button>)}
                  </div>
                  <span className="hint">Amplitudes typiques en mV : 0,5 à 2{lecture?.unite ? ` · votre fichier : ${lecture.unite.min.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} à ${lecture.unite.max.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}` : ''}</span>
                </fieldset>
              </div>
            )}
            {lecture?.apercu?.length > 1 && (
              <div className="apercu-trace">
                <div className="apercu-tete"><span>Aperçu · dérivation II</span><span>{lecture.fs ? `0 – ${Math.min(10, Math.round((lecture.points ?? 0) / lecture.fs))} s` : 'début du fichier'}</span></div>
                <ApercuTrace valeurs={lecture.apercu} />
              </div>
            )}
            <details className="disclosure hide-easy">
              <summary>Options avancées</summary>
              <div className="field">
                <label htmlFor="modele">Modèle d’analyse</label>
                <select id="modele" className="input" value={modele} onChange={(e) => setModele(e.target.value)}>
                  <option value="ResNet1D">ResNet1D (par défaut, recommandé)</option>
                  <option value="Transformer">Transformer</option>
                </select>
              </div>
            </details>
            <p className="small muted" style={{ margin: 0 }}>En lançant l’analyse, ce fichier est enregistré dans votre dossier. Vous pouvez le supprimer à tout moment.</p>
            <div className="row reglages-actions">
              <button type="button" className="btn btn-lg" onClick={analyser} disabled={envoi || !(fs >= 50 && fs <= 5000)}>
                Analyser mon ECG <Icon name="arrow" />
              </button>
              <button type="button" className="btn btn-secondary btn-lg" onClick={recommencer}>Changer de fichier</button>
            </div>
          </section>
          <AideFichier />
        </div>
      )}

      {envoi && <Analyse modele={modele} envoi={progression} />}

      {etape === 2 && inexploitable && (
        <section className="card stack" aria-labelledby="e3" data-testid="inexploitable">
          <h2 id="e3">3. Le signal n’est pas exploitable</h2>
          <div className="alert alert-warning"><Icon name="alert" /><p>{inexploitable.consignes}</p></div>
          {inexploitable.demande_ecg && <p>Votre demande d’ECG reste en attente.</p>}
          <div><button type="button" className="btn btn-lg" onClick={recommencer}>Importer un autre fichier</button></div>
        </section>
      )}
    </div>
  )
}
