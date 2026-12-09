import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { api } from '../lib/api.js'
import { dateCourte } from '../lib/format.js'
import { t } from '../lib/i18n.js'
import ConfirmDialog from './ConfirmDialog.jsx'
import Icon from './Icon.jsx'

/** Demande d'ECG en attente : visible partout où le patient arrive, n'expire jamais d'elle-même. */
export default function PendingEcgCard({ compact = false }) {
  const { demande, setDemande } = useAuth()
  const [confirmer, setConfirmer] = useState(false)
  const [erreur, setErreur] = useState('')
  if (!demande || demande.statut !== 'en_attente') return null

  const annuler = async () => {
    try {
      await api(`/ecg/requests/${demande.id}/cancel`, { method: 'POST' })
      setDemande(null)
    } catch (e) {
      setErreur(e.message)
    }
    setConfirmer(false)
  }

  return (
    <section className="card pending-card" aria-labelledby="demande-titre" data-testid="demande-ecg">
      <div className="row" style={{ alignItems: 'flex-start', gap: 'var(--space-4)' }}>
        <span className="ico-pulse" aria-hidden="true"><Icon name="pulse" size={26} /></span>
        <div style={{ flex: 1, minWidth: 220 }} className="stack-sm">
          <h2 id="demande-titre" style={{ margin: 0, fontSize: 'var(--fs-lg)' }}>{t('demande.titre')}</h2>
          <p style={{ margin: 0 }}>{t('demande.texte', { date: dateCourte(demande.created_at) })}</p>
          {!compact && demande.motif && <p className="muted small" style={{ margin: 0 }}>Motif : « {demande.motif} »</p>}
          {erreur && <p className="error-text" role="alert">{erreur}</p>}
        </div>
        <div className="row">
          <Link className="btn" to="/espace/ecg/import"><Icon name="upload" /> {t('demande.importer')}</Link>
          <button type="button" className="btn btn-ghost hide-easy" onClick={() => setConfirmer(true)}>{t('demande.annuler')}</button>
        </div>
      </div>
      <ConfirmDialog open={confirmer} titre="Annuler la demande d'ECG ?" confirmer="Oui, annuler la demande"
        annuler="Non, la garder" onConfirm={annuler} onCancel={() => setConfirmer(false)}>
        <p>CorIA notera que vous ne pouvez pas faire cet ECG et en tiendra compte lors de votre prochaine conversation. Parlez-en à votre médecin si vos symptômes continuent.</p>
      </ConfirmDialog>
    </section>
  )
}
