import { useEffect, useRef } from 'react'

/** Dialogue modal natif (focus piégé, Échap pour fermer). Aucune action destructrice sans confirmation. */
export default function ConfirmDialog({ open, titre, children, confirmer = 'Confirmer', annuler = 'Annuler',
  danger = false, onConfirm, onCancel, confirmDisabled = false }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal?.()
    if (!open && d.open) d.close?.()
  }, [open])
  if (!open) return null
  return (
    <dialog ref={ref} className="modal" aria-labelledby="dlg-titre" onCancel={(e) => { e.preventDefault(); onCancel?.() }}>
      <div className="modal-body stack">
        <h2 id="dlg-titre">{titre}</h2>
        <div>{children}</div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>{annuler}</button>
          <button type="button" className={`btn ${danger ? 'btn-danger' : ''}`} onClick={onConfirm} disabled={confirmDisabled}>{confirmer}</button>
        </div>
      </div>
    </dialog>
  )
}
