import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'
import { ACCEPT, MAX_MO, verifierFichiers } from '../lib/ecgFile.js'

const ETAPES = ['Déposer le fichier', 'Vérifier les réglages', 'Résultat']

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
  const [inexploitable, setInexploitable] = useState(null)
  const input = useRef(null)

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
    const form = new FormData()
    fichiers.forEach((f) => form.append('fichiers', f))
    form.append('fs', String(fs))
    form.append('unite', unite)
    form.append('modele', modele)
    try {
      const r = await api('/ecg/upload', { method: 'POST', form })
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

  return (
    <div className="container page stack" style={{ maxWidth: 860 }}>
      <PendingEcgCard compact />
      <div className="page-head"><div><h1>Importer mon ECG</h1><p>Uniquement un ECG numérique 12 dérivations : CSV, WFDB (.hea + .dat) ou NPY.</p></div></div>
      <ol className="stepper" aria-label="Étapes">
        {ETAPES.map((e, i) => <li key={e} aria-current={i === etape ? 'step' : undefined} data-done={i < etape}>{e}</li>)}
      </ol>
      {erreur && <div className="alert alert-danger" role="alert" data-testid="erreur-import"><Icon name="alert" /><p>{erreur}</p></div>}

      {etape === 0 && (
        <section className="stack" aria-labelledby="e1">
          <h2 id="e1">1. Déposez votre fichier ECG</h2>
          <div className="dropzone" data-over={survol}
            onDragOver={(e) => { e.preventDefault(); setSurvol(true) }} onDragLeave={() => setSurvol(false)}
            onDrop={(e) => { e.preventDefault(); setSurvol(false); choisir(e.dataTransfer.files) }}
            onClick={() => input.current?.click()}>
            <Icon name="upload" size={48} style={{ margin: '0 auto var(--space-3)' }} />
            <p><strong>Glissez votre fichier ici</strong> ou</p>
            <button type="button" className="btn btn-lg" onClick={(e) => { e.stopPropagation(); input.current?.click() }}>Choisir un fichier</button>
            <p className="small muted" style={{ marginTop: 'var(--space-3)' }}>CSV, NPY, ou les deux fichiers .hea et .dat ensemble · {MAX_MO} Mo maximum</p>
            <label htmlFor="fichier-ecg" className="sr-only">Fichier ECG (CSV, NPY, ou .hea et .dat)</label>
            <input id="fichier-ecg" ref={input} type="file" accept={ACCEPT} multiple hidden data-testid="input-ecg"
              onChange={(e) => { choisir(e.target.files); e.target.value = '' }} />
          </div>
          <details className="disclosure hide-easy">
            <summary>Quel fichier demander ? Aide sur les formats</summary>
            <ul>
              <li><strong>CSV</strong> : une colonne par dérivation (I, II, III, aVR, aVL, aVF, V1 à V6), une ligne par mesure, au moins 10 secondes. Une colonne « temps » en secondes est acceptée.</li>
              <li><strong>WFDB</strong> : deux fichiers du même nom, <code>.hea</code> (en-tête) et <code>.dat</code> (signal). Sélectionnez-les ensemble.</li>
              <li><strong>NPY</strong> : tableau NumPy 12 × N, dans l’ordre standard des dérivations.</li>
              <li>Les photos, scans, PDF ou documents ne sont pas acceptés : demandez le <strong>fichier numérique</strong> au centre où vous avez fait l’examen.</li>
            </ul>
            <a className="btn btn-secondary" href="/api/ecg/template.csv" download><Icon name="download" /> Télécharger un CSV modèle</a>
          </details>
        </section>
      )}

      {etape === 1 && (
        <section className="card stack" aria-labelledby="e2">
          <h2 id="e2">2. Vérifiez les réglages</h2>
          <p>Fichier : <strong>{fichiers.map((f) => f.name).join(' + ')}</strong> ({format.toUpperCase()})</p>
          {format === 'wfdb' ? (
            <p className="alert alert-info"><Icon name="info" /> La fréquence et l’unité sont lues dans l’en-tête WFDB.</p>
          ) : (
            <div className="grid-2">
              <div className="field">
                <label htmlFor="fs">Fréquence d’échantillonnage (Hz)</label>
                <span className="hint" id="fs-hint">Souvent 100, 250 ou 500. Ignorée si votre CSV contient une colonne « temps ».</span>
                <input id="fs" className="input" type="number" min={50} max={5000} value={fs} aria-describedby="fs-hint" onChange={(e) => setFs(Number(e.target.value))} />
              </div>
              <fieldset>
                <legend>Unité du signal</legend>
                <div className="row">
                  {['mV', 'µV'].map((u) => (
                    <label key={u} className="check"><input type="radio" name="unite" checked={unite === u} onChange={() => setUnite(u)} /> {u}</label>
                  ))}
                </div>
              </fieldset>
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
          <p className="small muted">En analysant ce fichier, il est enregistré dans votre dossier. Vous pourrez le supprimer avec votre compte.</p>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={recommencer}>Changer de fichier</button>
            <button type="button" className="btn btn-lg" onClick={analyser} disabled={envoi || !(fs >= 50 && fs <= 5000)}>
              {envoi ? 'Analyse en cours…' : 'Analyser mon ECG'}
            </button>
          </div>
          {envoi && <p role="status" className="muted">Contrôle qualité, analyse et mesures… quelques secondes.</p>}
        </section>
      )}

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
