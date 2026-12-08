export function publicRoute(hash = '') {
  const path = hash.replace(/^#/, '').split('?')[0];
  if (path === '/connexion') return 'login';
  if (path === '/inscription') return 'signup';
  if (path === '/espace' || path === '/espace/ecg') return 'patient';
  return 'landing';
}

export function validateSignup(password, confirmation) {
  if (password.length < 8) return 'Choisissez un mot de passe d’au moins 8 caractères.';
  if (password !== confirmation) return 'Les deux mots de passe ne correspondent pas.';
  return '';
}
