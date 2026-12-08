import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import EcgViewer, { binsChaleur } from '../components/EcgViewer.jsx'
import { Jauge, TableMesures } from '../pages/EcgResult.jsx'

const LEADS = ['I', 'II', 'III', 'AVR', 'AVL', 'AVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6']
const signal = LEADS.map(() => Array.from({ length: 1000 }, (_, i) => Math.sin(i / 10)))
const carte = LEADS.map((_, l) => Array.from({ length: 1000 }, (_, i) => (l === 1 && i > 300 && i < 400 ? 1 : 0)))

it('carte de chaleur : seules les zones influentes sont colorées', () => {
  const bins = binsChaleur(carte)
  expect(bins[0]).toHaveLength(0)
  expect(bins[1].length).toBeGreaterThan(10)
  expect(binsChaleur(null)).toBeNull()
})

it('visualiseur : 12 dérivations, une seule, zoom et mention obligatoire', () => {
  render(<EcgViewer signal={signal} leads={LEADS} carte={carte} segments={[{ debut_s: 3, fin_s: 4, score: 0.5, onde: 'QRS', battement: 4 }]} />)
  expect(screen.getByRole('img', { name: /12 dérivations/ })).toBeInTheDocument()
  expect(screen.getAllByText(/pas une localisation médicale/).length).toBeGreaterThan(0)
  fireEvent.change(screen.getByLabelText('Dérivations affichées'), { target: { value: '1' } })
  expect(screen.getByRole('img', { name: /dérivation II/ })).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Zoomer' }))
  expect(screen.getByText('2.5 s – 7.5 s')).toBeInTheDocument()
  fireEvent.focus(screen.getByRole('button', { name: /Zone influente 1/ }))
  expect(screen.getByRole('tooltip')).toHaveTextContent('Le modèle a surtout regardé cette zone')
})

it('jauge et tableau : le sens n’est pas porté par la couleur seule', () => {
  render(<><Jauge classe="MI" proba={0.75} seuil={0.4} positif />
    <TableMesures mesures={[{ cle: 'qrs_ms', nom: 'Durée QRS', valeur: 130, valeur_texte: '130', unite: 'ms', reference: '< 120 ms', etat: 'au-dessus' }]} /></>)
  expect(screen.getByText('au-dessus du seuil')).toBeInTheDocument()
  expect(screen.getByText('! au-dessus')).toBeInTheDocument()
})
