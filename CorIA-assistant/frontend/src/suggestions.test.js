import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestionsFor } from './suggestions.js';

test('la question de durée propose des durées et garde une réponse incertaine', () => {
  const choices = suggestionsFor('Vous décrivez des palpitations. Depuis quand les ressentez-vous ?');
  assert.ok(choices.includes('Depuis aujourd’hui'));
  assert.ok(choices.includes('Je ne sais pas exactement'));
});
test('le contexte précédent ne détourne pas les réponses de la dernière question', () => {
  const choices = suggestionsFor('Vous prenez un médicament. À quel moment cela arrive-t-il ?');
  assert.ok(choices.includes('Au repos'));
  assert.ok(!choices.includes('Je ne prends pas de traitement'));
});
test('la dernière question est privilégiée quand le message en contient deux', () => {
  assert.ok(suggestionsFor('Depuis quand ? Est-ce lié à un effort ?').includes('Pendant un effort'));
});
test('les accents et les retours à la ligne sont acceptés', () => {
  assert.ok(suggestionsFor('Parlons de votre santé.\nQuels sont vos antécédents familiaux ?').includes('Aucun à ma connaissance'));
});
test('une question sur le traitement permet de ne pas connaître son nom', () => {
  assert.ok(suggestionsFor('Prenez-vous un médicament ?').includes('Je ne connais pas son nom'));
});
test('une formulation inconnue reçoit des propositions neutres', () => {
  assert.deepEqual(suggestionsFor('Pouvez-vous décrire cette sensation ?'), ['Je vais vous expliquer', 'Pouvez-vous préciser la question ?', 'Je ne sais pas exactement']);
});
test('l’accueil propose plusieurs motifs sans imposer une réponse', () => {
  assert.ok(suggestionsFor('Comment vous sentez-vous aujourd’hui ?').includes('J’ai une question sur mon ECG'));
});
