// Données de la maquette D. Toutes les valeurs patient sont FICTIVES (démonstration).

export const ZONES = [
  {
    id: 'sinus', nom: 'Nœud sinusal', court: 'Le chef d’orchestre',
    texte: 'Un petit groupe de cellules, logé dans l’oreillette droite, qui donne le signal de chaque battement : environ 60 à 100 fois par minute au repos.',
    ecg: 'Son signal lance l’onde P, au tout début de chaque battement sur l’ECG.',
    camera: [-1.9, 1.5, 2.7], cible: [-0.25, 0.8, 0.15],
  },
  {
    id: 'od', nom: 'Oreillette droite', court: 'Elle accueille le sang du corps',
    texte: 'Elle reçoit le sang qui revient du corps, pauvre en oxygène, puis le pousse doucement vers le ventricule droit.',
    ecg: 'Sa contraction, avec celle de l’oreillette gauche, dessine l’onde P.',
    camera: [-2.4, 0.8, 3.4], cible: [-0.30, 0.35, 0.0],
  },
  {
    id: 'og', nom: 'Oreillette gauche', court: 'Elle accueille le sang des poumons',
    texte: 'Elle reçoit le sang riche en oxygène qui arrive des poumons, puis le transmet au ventricule gauche.',
    ecg: 'Elle participe elle aussi à l’onde P.',
    camera: [2.2, 1.9, -2.9], cible: [-0.05, 0.55, -0.4],
  },
  {
    id: 'vd', nom: 'Ventricule droit', court: 'Il envoie le sang vers les poumons',
    texte: 'Il pousse le sang vers les poumons, où il se recharge en oxygène. Sa paroi est plus fine que celle du ventricule gauche.',
    ecg: 'Sa contraction fait partie du complexe QRS, le grand pic de l’ECG.',
    camera: [-1.5, -0.4, 3.7], cible: [0.25, -0.25, 0.3],
  },
  {
    id: 'vg', nom: 'Ventricule gauche', court: 'La pompe principale',
    texte: 'C’est la pompe la plus puissante : elle envoie le sang oxygéné dans tout le corps, par l’aorte. Sa paroi est la plus épaisse du cœur.',
    ecg: 'Sa contraction forme l’essentiel du QRS ; sa récupération dessine l’onde T.',
    camera: [2.7, -0.5, 3.0], cible: [0.75, -0.35, 0.0],
  },
]

export const VUE_GLOBALE = { camera: [0, 0.45, 7.4], cible: [0, 0.12, 0] }

export const PATIENT = { prenom: 'Sara', initiales: 'SM' }

// 30 jours de fréquence cardiaque au repos (bpm), fictifs.
export const FC = [71, 72, 70, 73, 71, 70, 72, 71, 69, 72, 71, 70, 73, 72, 70, 71, 69, 70, 72, 71, 70, 69, 71, 70, 72, 70, 69, 71, 70, 71,
  70, 71, 69, 72, 70, 68, 69, 71, 70, 69, 68, 70, 72, 71, 69, 68, 67, 69, 70, 68, 67, 68, 69, 67, 68, 66, 68, 67, 69, 68]
  .map((v, i) => ({ jour: i + 1, v }))

// 14 relevés de tension (mmHg), fictifs.
export const TENSION = [[128, 82], [126, 80], [131, 84], [124, 79], [127, 81], [125, 80], [129, 83], [123, 78], [126, 80], [124, 79], [122, 78], [125, 80], [123, 79], [124, 79]]
  .map(([sys, dia], i) => ({ i, sys, dia }))

// Poids (kg) sur 12 semaines, fictif.
export const POIDS = [64.8, 64.6, 64.9, 64.5, 64.3, 64.4, 64.1, 64.2, 63.9, 64.0, 63.8, 63.9].map((v, i) => ({ i, v }))

export const ECGS = [
  { id: 3, date: '9 décembre 2026', heure: '10 h 12', statut: 'verifier', resume: 'À vérifier avec un médecin', fc: 72 },
  { id: 2, date: '2 décembre 2026', heure: '18 h 40', statut: 'ok', resume: 'Aucune anomalie repérée par le modèle', fc: 68 },
  { id: 1, date: '14 novembre 2026', heure: '09 h 05', statut: 'ok', resume: 'Aucune anomalie repérée par le modèle', fc: 70 },
]

export const PIPELINE = [
  ['ECG 12 dérivations', 'Votre fichier numérique, tel que l’appareil l’a enregistré.'],
  ['Prétraitement', 'Le signal est nettoyé et vérifié : sa qualité est notée.'],
  ['Classification', 'Un modèle entraîné sur 21 000 ECG estime cinq grandes catégories.'],
  ['Explication', 'Les zones du tracé qui ont compté pour le modèle sont repérées.'],
  ['Rédaction', 'Une IA traduit le résultat en mots simples, sans inventer de chiffre.'],
  ['Compte rendu', 'Une fiche claire, à montrer à votre médecin.'],
]
