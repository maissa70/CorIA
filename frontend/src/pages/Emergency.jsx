import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { api } from '../lib/api.js'

/** Fiche urgence : contacts, traitements et allergies, lisible en un coup d'œil (à montrer aux secours). */
export default function Emergency() {
  const [f, setF] = useState(null)
  useEffect(() => { api('/reports/emergency').then(setF).catch(() => setF({})) }, [])
  const ligne = (titre, valeur, icone) => (
    <div className="rec-item" style={{ alignItems: 'flex-start' }}>
      <span className="ico" aria-hidden="true"><Icon name={icone} size={20} /></span>
      <span className="txt">
        <span>{titre}</span>
        <strong style={{ fontSize: 'var(--fs-lg)' }}>{valeur || <span className="muted" style={{ fontWeight: 400 }}>Non renseigné</span>}</strong>
      </span>
    </div>
  )
  return (
    <div className="stack" style={{ maxWidth: 820 }}>
      <div className="page-head">
        <div><h1>Ma fiche d’urgence</h1><p>À montrer aux secours ou à un soignant. Accessible en un geste depuis le menu.</p></div>
      </div>
      <a className="btn btn-call btn-danger" style={{ color: '#fff', background: 'var(--red-700)' }} href="tel:190"><Icon name="phone" size={34} /> Appeler le 190</a>
      {f == null ? (
        <div className="stack-sm" role="status"><span className="sr-only">Chargement…</span>{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}</div>
      ) : (
        <section className="card stack" aria-labelledby="t-fiche">
          <div className="card-head"><h2 id="t-fiche"><span className="ico ico-solid"><Icon name="shield" size={20} /></span> Informations essentielles</h2></div>
          {f.contact_urgence_tel && (
            <a className="btn btn-lg btn-secondary" href={`tel:${f.contact_urgence_tel.replace(/\s/g, '')}`}><Icon name="phone" /> Appeler {f.contact_urgence_nom || 'mon contact'} ({f.contact_urgence_tel})</a>
          )}
          <div className="stack-sm">
            {ligne('Nom', [f.nom, f.age ? `${f.age} ans` : null].filter(Boolean).join(', '), 'user')}
            {ligne('Allergies', f.allergies, 'alert')}
            {ligne('Traitements', f.traitements, 'file')}
            {ligne('Antécédents', f.antecedents, 'heart')}
            {ligne('Contact d’urgence', [f.contact_urgence_nom, f.contact_urgence_tel].filter(Boolean).join(' · '), 'phone')}
          </div>
          <p style={{ margin: 0 }}><Link className="link-arrow" to="/espace/profil">Modifier ces informations <Icon name="arrow" size={16} /></Link></p>
        </section>
      )}
    </div>
  )
}
