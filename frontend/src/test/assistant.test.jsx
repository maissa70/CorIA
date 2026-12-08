import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import UrgenceOverlay from '../components/UrgenceOverlay.jsx'
import PendingEcgCard from '../components/PendingEcgCard.jsx'
import { AuthProvider } from '../context/AuthContext.jsx'
import { suggestionsFor } from '../lib/suggestions.js'

it('alerte urgence plein écran : bouton tel:190 et fermeture', async () => {
  const fermer = vi.fn()
  render(<UrgenceOverlay message="Appelez le 190" onFermer={fermer} />)
  expect(screen.getByRole('alertdialog')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Appeler le 190/ })).toHaveAttribute('href', 'tel:190')
  await userEvent.click(screen.getByRole('button', { name: /J'ai compris/ }))
  expect(fermer).toHaveBeenCalled()
})

it('propositions de réponse selon la dernière question', () => {
  expect(suggestionsFor('Depuis combien de temps ?')[0]).toMatch(/Depuis/)
  expect(suggestionsFor('Prenez-vous un traitement ?')).toContain('Je ne prends pas de traitement')
})

it('la carte de demande d’ECG en attente s’affiche avec le bouton d’import', async () => {
  globalThis.fetch = vi.fn().mockResolvedValue({
    ok: true, status: 200, headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => ({ id: 1, email: 'a@b.c', demande_ecg: { id: 3, statut: 'en_attente', motif: 'palpitations', created_at: '2026-12-12T10:00:00' } }),
  })
  render(<MemoryRouter><AuthProvider><PendingEcgCard /></AuthProvider></MemoryRouter>)
  expect(await screen.findByText(/demandé le 12\/12 est en attente/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: /Importer mon ECG/ })).toHaveAttribute('href', '/espace/ecg/import')
})
