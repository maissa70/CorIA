// Propositions de réponse (reprises de l’ancien front) : aide à la saisie uniquement, aucune décision médicale.
export function suggestionsFor(text) {
  const questions = text.match(/[^.!?؟\n]*[?؟]/gu);
  const question = questions?.at(-1) || text;
  const normalized = question.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (/depuis|combien de temps|quand|duree|commence/.test(normalized)) return ['Depuis aujourd’hui', 'Depuis quelques jours', 'Depuis plusieurs semaines', 'Je ne sais pas exactement'];
  if (/intensite|echelle|\bforte?\b|douleur/.test(normalized)) return ['C’est léger', 'C’est modéré', 'C’est intense', 'J’ai du mal à le décrire'];
  if (/traitement|medicament|prenez/.test(normalized)) return ['Je ne prends pas de traitement', 'Je vais préciser mon traitement', 'Je ne connais pas son nom'];
  if (/antecedent|famille|familial/.test(normalized)) return ['Aucun à ma connaissance', 'Oui, je vais préciser', 'Je ne sais pas'];
  if (/effort|repos|circonstance|moment|declench/.test(normalized)) return ['Au repos', 'Pendant un effort', 'En période de stress', 'Sans raison apparente'];
  if (/frequence|souvent|fois|regulier/.test(normalized)) return ['C’est la première fois', 'De temps en temps', 'Tous les jours', 'Cela varie'];
  if (/autre|associe|accompagne/.test(normalized)) return ['Je ne remarque rien d’autre', 'Oui, je vais vous expliquer', 'Je ne suis pas sûr(e)'];
  if (/sentez|amene|ressentez|aider|comment allez/.test(normalized)) return ['J’ai des palpitations', 'J’ai une question sur mon ECG', 'Je voudrais parler de mon stress', 'Je me sens bien, je m’informe'];
  return ['Je vais vous expliquer', 'Pouvez-vous préciser la question ?', 'Je ne sais pas exactement'];
}
