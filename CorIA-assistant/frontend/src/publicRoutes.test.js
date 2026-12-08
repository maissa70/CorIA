import test from 'node:test';
import assert from 'node:assert/strict';
import { publicRoute, validateSignup } from './publicRoutes.js';

test('l’accueil est la destination initiale et conserve les ancres des sections', () => {
  for (const hash of ['', '#/', '#fonctionnalites', '#analyse-ecg', '#questions', '#inconnu']) assert.equal(publicRoute(hash), 'landing');
});
test('connexion et inscription ont des destinations distinctes', () => {
  assert.equal(publicRoute('#/connexion'), 'login');
  assert.equal(publicRoute('#/inscription'), 'signup');
});
test('la démonstration donne accès à l’espace patient et aux ECG', () => {
  assert.equal(publicRoute('#/espace'), 'patient');
  assert.equal(publicRoute('#/espace/ecg'), 'patient');
  assert.equal(publicRoute('#/espace-autre'), 'landing');
});
test('les mots de passe courts et les confirmations différentes sont refusés', () => {
  assert.notEqual(validateSignup('court', 'court'), '');
  assert.notEqual(validateSignup('demo-pass-123', 'different-123'), '');
  assert.equal(validateSignup('demo-pass-123', 'demo-pass-123'), '');
});
