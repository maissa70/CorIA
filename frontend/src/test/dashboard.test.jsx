import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { expect, it } from 'vitest'
import LineChart from '../components/LineChart.jsx'
import { ListeChronologie } from '../pages/Dashboard.jsx'

it('courbe d’évolution accessible (valeurs dans le libellé)', () => {
  render(<LineChart titre="Fréquence cardiaque" unite="bpm" points={[{ date: '01/12', valeur: 72 }, { date: '08/12', valeur: 88 }]} reference={[60, 100]} />)
  expect(screen.getByRole('img', { name: /01\/12 72 bpm, 08\/12 88 bpm/ })).toBeInTheDocument()
})

it('courbe sans valeur : message clair', () => {
  render(<LineChart titre="QTc" unite="ms" points={[{ date: '01/12', valeur: null }]} />)
  expect(screen.getByText(/Pas encore de valeur mesurable/)).toBeInTheDocument()
})

it('chronologie : l’urgence est signalée par un texte, pas seulement une couleur', () => {
  render(<MemoryRouter><ListeChronologie evenements={[
    { type: 'orientation', issue: 'urgence', date: '2026-12-08T10:00:00', titre: 'Orientation : urgence', lien: null },
    { type: 'prediction', date: '2026-12-07T10:00:00', titre: 'Résultat d’ECG', texte: 'Aucune anomalie', lien: '/espace/ecg/1' },
  ]} /></MemoryRouter>)
  expect(screen.getByText('190')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Résultat d’ECG' })).toHaveAttribute('href', '/espace/ecg/1')
})
