import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { api } from '../lib/api.js'

/** Fiche urgence : contacts, traitements et allergies, lisible en un coup d'œil (à montrer aux secours). */
export default function Emergency() {
  const [f, setF] = useState(null)
  useEffect(() => { api('/reports/emergency').then(setF).catch(() => setF({})) }, [])
  const ligne = (titre, valeur) => (
    <div className="card stack" style={{ boxShadow: 'none' }}>
      <span className="eyebrow" style={{ margin: 0 }}>{titre}</span>
      <p style={{ fontSize: 'var(--fs-lg)', margin: 0 }}>{valeur || <span className="muted">Non renseigné</span>}</p>
    </div>
  )
  return (
    <div className="container page stack" style={{ maxWidth: 760 }}>
      <h1>Ma fiche urgence</h1>
      <a className="btn btn-call btn-danger" style={{ color: '#fff', background: 'var(--red-700)' }} href="tel:190"><Icon name="phone" size={34} /> Appeler le 190</a>
      {f && (
        <>
          {f.contact_urgence_tel && (
            <a className="btn btn-lg btn-secondary" href={`tel:${f.contact_urgence_tel.replace(/\s/g, '')}`}><Icon name="phone" /> Appeler {f.contact_urgence_nom || 'mon contact'} ({f.contact_urgence_tel})</a>
          )}
          {ligne('Nom', [f.nom, f.age ? `${f.age} ans` : null].filter(Boolean).join(', '))}
          {ligne('Allergies', f.allergies)}
          {ligne('Traitements', f.traitements)}
          {ligne('Antécédents', f.antecedents)}
          {ligne('Contact d’urgence', [f.contact_urgence_nom, f.contact_urgence_tel].filter(Boolean).join(' · '))}
        </>
      )}
      <p><Link to="/espace/profil">Modifier ces informations</Link></p>
    </div>
  )
}
