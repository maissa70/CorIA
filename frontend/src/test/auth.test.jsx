import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { expect, it, vi } from 'vitest'
import { AuthProvider } from '../context/AuthContext.jsx'
import { PrefsProvider } from '../context/PrefsContext.jsx'
import { Register } from '../pages/Auth.jsx'
import { peutAfficher3D } from '../components/HeroHeart.jsx'

function monter(ui) {
  globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}), headers: new Headers() })
  return render(<MemoryRouter><PrefsProvider><AuthProvider>{ui}</AuthProvider></PrefsProvider></MemoryRouter>)
}

it('inscription : erreurs humaines, consentement santé obligatoire', async () => {
  monter(<Register />)
  await userEvent.click(screen.getByRole('button', { name: 'Créer mon compte' }))
  expect(screen.getByText(/adresse e-mail valide/)).toBeInTheDocument()
  expect(screen.getByText(/au moins 8 caractères\./)).toBeInTheDocument()
  expect(screen.getByText(/Cochez cette case/)).toBeInTheDocument()
  expect(screen.getByLabelText('Adresse e-mail')).toHaveAttribute('aria-invalid', 'true')
})

it('pas de 3D en Lecture facile ni sans WebGL (jsdom)', () => {
  expect(peutAfficher3D({ easy: true })).toBe(false)
  expect(peutAfficher3D({ easy: false })).toBe(false)
})
