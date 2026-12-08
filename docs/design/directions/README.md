# Trois directions de design

Ouvrez `index.html` ou directement l'une des pages. Chaque page montre le même trio d'écrans :
- l'accueil « Aujourd'hui » ;
- la conversation avec CorIA ;
- le résultat d'un ECG.

Chaque écran est présenté en ordinateur (1280 px, affiché à 74 %) et en mobile (390 px). Le bouton « Voir en mode sombre » bascule le thème. Des aperçus PNG figurent dans `apercus/`.

Le contenu et l'architecture sont **identiques** dans les trois :
- 5 entrées de navigation ;
- le 190 discret dans l'en-tête ;
- une seule action principale ;
- le résultat en ambre « À vérifier avec un médecin » ;
- le rouge réservé à l'urgence.

Seules la palette, la typographie et la composition changent.

| | A · Jardin de sauge | B · Brume du matin | C · Papier clinique |
|---|---|---|---|
| Ambiance | Calm / Headspace, organique | Aube, enveloppante, grand public | Apple Santé, carnet de santé |
| Fond | Lin chaud `#F6F2EC` | Bleu brume `#EDF2F7` avec un ciel en dégradé | Papier `#F7F5F1` |
| Principale | Sauge profonde `#2F6B63` | Bleu ardoise `#3A5A86` | Ardoise encre `#2E4A63` |
| Accent cœur | Corail `#E8846E` | Pêche `#F2A283` | Abricot `#E8946E` |
| Typographie | Fraunces (serif douce) pour les titres, Figtree pour le texte | Nunito Sans (ronde) partout | Atkinson Hyperlegible partout |
| Formes | Cartes flottantes, ombres diffuses, formes organiques | Tout arrondi (28–32 px), tuiles pastel sans bordure | Rayons de 16 px, filets fins, listes groupées, peu d'ombres |
| Navigation ordinateur | Barre latérale claire | Rail flottant (icône au-dessus du libellé) | Barre latérale avec filet |
| Chat | Bulles douces | Bulles très rondes, ombrées | Transcription : CorIA sans bulle, patient en bulle teintée |
| Résultat | Grand titre en serif | Grand titre rond, « Ce que je fais » sur fond teinté | Titre éditorial, sur-titres en capitales |

Vous pouvez aussi combiner des éléments de plusieurs directions. Par exemple : la palette de A, la typographie de C et le rail de B.

Les pages sont générées par `_generer.py` : `python _generer.py .`.
