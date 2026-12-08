import { describe, expect, it } from 'vitest'
import { ACCEPT, MESSAGE_REFUS, verifierFichiers } from '../lib/ecgFile.js'

const f = (name, size = 100) => ({ name, size })

describe('contrôle des fichiers ECG côté navigateur', () => {
  it('accepte CSV, NPY et la paire WFDB', () => {
    expect(verifierFichiers([f('ecg.csv')])).toEqual({ ok: true, format: 'csv' })
    expect(verifierFichiers([f('ecg.NPY')])).toEqual({ ok: true, format: 'npy' })
    expect(verifierFichiers([f('a.hea'), f('a.dat')])).toEqual({ ok: true, format: 'wfdb' })
  })
  it.each(['photo.png', 'scan.jpg', 'ecg.pdf', 'video.mp4', 'archive.zip', 'compte-rendu.docx', 'sans_extension'])(
    'refuse %s avec le message qui dit quoi faire', (nom) => {
      expect(verifierFichiers([f(nom)])).toEqual({ ok: false, erreur: MESSAGE_REFUS })
    })
  it('explique qu’un WFDB a besoin des deux fichiers', () => {
    expect(verifierFichiers([f('a.hea')]).erreur).toMatch(/\.hea et le \.dat/)
  })
  it('refuse un fichier trop volumineux ou vide', () => {
    expect(verifierFichiers([f('a.csv', 30 * 1024 * 1024)]).ok).toBe(false)
    expect(verifierFichiers([f('a.csv', 0)]).ok).toBe(false)
  })
  it('l’attribut accept ne liste que les formats ECG', () => {
    expect(ACCEPT).toBe('.csv,.npy,.hea,.dat')
  })
})
