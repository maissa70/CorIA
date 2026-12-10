import { afterEach, expect, it, vi } from 'vitest'
import { api, messageChamp } from '../lib/api.js'
import { forceMotDePasse } from '../pages/Auth.jsx'

afterEach(() => vi.restoreAllMocks())

it('B1 : un 422 du serveur remonte le détail par champ, en français', async () => {
  const detail = [
    { type: 'value_error', loc: ['body', 'email'], msg: 'value is not a valid email address: …',
      ctx: { reason: 'The part after the @-sign is a special-use or reserved name that cannot be used with email.' } },
    { type: 'string_too_short', loc: ['body', 'password'], msg: 'String should have at least 8 characters', ctx: { min_length: 8 } },
  ]
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ detail }), { status: 422, headers: { 'Content-Type': 'application/json' } }))
  const err = await api('/auth/register', { method: 'POST', json: {} }).catch((e) => e)
  expect(err.status).toBe(422)
  expect(err.champs.email).toBe('Ce domaine n’accepte pas d’e-mails. Utilisez votre adresse habituelle.')
  expect(err.champs.password).toMatch(/au moins 8 caractères/)
})

it('messages de champ : @ manquant et champ obligatoire', () => {
  expect(messageChamp({ loc: ['body', 'email'], ctx: { reason: 'An email address must have an @-sign.' } })).toMatch(/signe @/)
  expect(messageChamp({ type: 'missing', loc: ['body', 'display_name'] })).toBe('Ce champ est obligatoire.')
})

it('jauge du mot de passe', () => {
  expect(forceMotDePasse('').niveau).toBe(0)
  expect(forceMotDePasse('court').niveau).toBe(1)
  expect(forceMotDePasse('motdepasse').niveau).toBe(2)
  expect(forceMotDePasse('MotDePasse2026').niveau).toBe(4)
})
