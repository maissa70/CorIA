import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import ProfilAvatar from '../components/ProfilAvatar.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'
import { dateCourte } from '../lib/format.js'

const SEXES = { F: 'Femme', M: 'Homme', autre: 'Autre' }

/** Fiche d'urgence (maquette Urgence) : grand bouton 190, carte d'identité médicale,
    signes qui doivent faire appeler et conduite à tenir en attendant les secours. */
export default function Emergency() {
  const { user } = useAuth()
  const [f, setF] = useState(null)
  const [ecg, setEcg] = useState(null)
  useEffect(() => {
    api('/reports/emergency').then(setF).catch(() => setF({}))
    api('/history/dashboard').then((d) => setEcg(d.evolution?.at(-1) ?? null)).catch(() => {})
  }, [])
  const val = (v, important) => (v ? <dd className={important ? 'important' : ''}>{v}</dd> : <dd className="vide">Non renseigné</dd>)
  const dernierEcg = ecg ? [dateCourte(ecg.date), ecg.fc_bpm != null && `${Math.round(ecg.fc_bpm)} bpm`, ecg.qtc_bazett_ms != null && `QTc ${Math.round(ecg.qtc_bazett_ms)} ms`].filter(Boolean).join(' · ') : null
  return (
    <div className="stack urgence3">
      <div className="page-head">
        <div><h1>Ma fiche d’urgence</h1><p>À montrer aux secours ou à un soignant. Accessible en un geste depuis chaque écran.</p></div>
      </div>
      <a className="appel-190" href="tel:190"><Icon name="phone" size={36} /> Appeler le 190</a>

      <div className="urgence3-grille">
        {f == null ? (
          <div className="stack-sm" role="status"><span className="sr-only">Chargement…</span>{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 64 }} />)}</div>
        ) : (
          <section className="identite" aria-labelledby="t-fiche">
            <div className="identite-tete">
              <ProfilAvatar user={user} taille={60} />
              <div>
                <h2 id="t-fiche">{f.nom || 'Mon identité'}</h2>
                <span>{[SEXES[f.sexe], f.age ? `${f.age} ans` : null].filter(Boolean).join(' · ') || 'Sexe et âge non renseignés'}</span>
              </div>
              <svg className="croix" width="40" height="40" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" /></svg>
            </div>
            <dl>
              <dt>Allergies</dt>{val(f.allergies, true)}
              <dt>Traitements</dt>{val(f.traitements)}
              <dt>Antécédents</dt>{val(f.antecedents)}
              <dt>Dernier ECG</dt>{val(dernierEcg)}
              <dt>Contact</dt>{val([f.contact_urgence_nom, f.contact_urgence_tel].filter(Boolean).join(' · '))}
            </dl>
            <div className="identite-pied">
              {f.contact_urgence_tel && (
                <a className="btn btn-secondary" href={`tel:${f.contact_urgence_tel.replace(/\s/g, '')}`}><Icon name="phone" /> Appeler {f.contact_urgence_nom || 'mon contact'}</a>
              )}
              <Link className="link-arrow" to="/espace/profil#sante">Modifier ces informations <Icon name="arrow" size={16} /></Link>
            </div>
          </section>
        )}

        <div className="urgence3-col">
          <section className="card" aria-labelledby="t-signes">
            <h2 id="t-signes">Appelez le 190 si vous avez</h2>
            <ul className="signes">
              <li>Une douleur ou une oppression dans la poitrine</li>
              <li>Un malaise ou une perte de connaissance</li>
              <li>Un essoufflement brutal</li>
              <li>Des palpitations avec vertiges</li>
            </ul>
          </section>
          <section className="card" aria-labelledby="t-attente">
            <h2 id="t-attente">En attendant les secours</h2>
            <ol className="attente">
              <li>Asseyez-vous ou allongez-vous, ne restez pas seul.</li>
              <li>Ne conduisez pas vous-même.</li>
              <li>Gardez cette fiche ouverte pour les secours.</li>
            </ol>
          </section>
        </div>
      </div>
    </div>
  )
}
