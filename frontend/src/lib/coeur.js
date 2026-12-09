// Zones du cœur 3D : textes éducatifs courts (aucun diagnostic) et cadrages de caméra.

export const VUE_GLOBALE = { camera: [0, 0.4, 8.6], cible: [0, -0.2, 0] }

export const ZONES = [
  {
    id: 'od', nom: 'Oreillette droite', court: 'Elle accueille le sang du corps',
    texte: 'Elle reçoit le sang qui revient du corps, pauvre en oxygène, puis le pousse vers le ventricule droit. Elle abrite le nœud sinusal, qui donne le départ de chaque battement.',
    ecg: 'Sa contraction dessine l’onde P, au tout début du battement.',
    onde: 'P', camera: [-2.4, 0.8, 3.4], cible: [-0.3, 0.35, 0],
  },
  {
    id: 'og', nom: 'Oreillette gauche', court: 'Elle accueille le sang des poumons',
    texte: 'Elle reçoit le sang riche en oxygène qui arrive des poumons, puis le transmet au ventricule gauche.',
    ecg: 'Elle participe elle aussi à l’onde P.',
    onde: 'P', camera: [2.2, 1.9, -2.9], cible: [-0.05, 0.55, -0.4],
  },
  {
    id: 'vd', nom: 'Ventricule droit', court: 'Il envoie le sang vers les poumons',
    texte: 'Il pousse le sang vers les poumons, où il se recharge en oxygène. Sa paroi est plus fine que celle du ventricule gauche.',
    ecg: 'Sa contraction fait partie du complexe QRS, le grand pic de l’ECG.',
    onde: 'QRS', camera: [-1.5, -0.4, 3.7], cible: [0.25, -0.25, 0.3],
  },
  {
    id: 'vg', nom: 'Ventricule gauche', court: 'La pompe principale',
    texte: 'C’est la pompe la plus puissante : elle envoie le sang oxygéné dans tout le corps, par l’aorte. Sa paroi est la plus épaisse du cœur.',
    ecg: 'Sa contraction forme l’essentiel du QRS ; sa récupération dessine l’onde T.',
    onde: 'QRS', camera: [2.4, -0.3, 3.0], cible: [0.45, -0.3, 0.05],
  },
  {
    id: 'aorte', nom: 'Aorte', court: 'La grande artère du corps',
    texte: 'C’est la plus grosse artère : elle part du ventricule gauche et distribue le sang oxygéné à tout l’organisme, du cerveau aux pieds.',
    ecg: 'L’aorte n’apparaît pas directement sur l’ECG : elle reçoit le sang éjecté pendant le QRS.',
    onde: null, camera: [1.4, 2.6, 4.0], cible: [0.45, 1.1, -0.2],
  },
]
