# Direction D — « Le calme précis »

> **Méthode.** La skill `frontend-design` demandée n'est pas disponible dans cet environnement : la commande `/plugin` est refusée. J'ai donc appliqué sa démarche à la main, dans cet ordre :
>
> 1. intention ;
> 2. direction d'art ;
> 3. jetons ;
> 4. composants ;
> 5. écrans ;
> 6. deux revues critiques sur captures ;
> 7. corrections.
>
> Ce dossier est une **maquette interactive séparée** (`frontend/prototype-d/`). L'application réelle, le backend et le pipeline ML n'ont pas été modifiés.

**Ouvrir la maquette**

1. Lancer `cd frontend && npm.cmd run dev`.
2. Ouvrir http://localhost:5173/prototype-d/.
3. Pour changer d'écran : `#/aujourdhui`, `#/coria`, `#/ecg`, `#/suivi`, `#/moi`.
4. Pour forcer un état : `?etat=vide`, `?etat=chargement` ou `?etat=erreur`. Le bouton « Démo » en bas à droite permet aussi de changer d'état à la volée.

---

## 1. Vision

CorIA s'adresse à des personnes inquiètes pour leur cœur. Ce sont souvent des seniors, souvent sur mobile. L'interface doit d'abord **apaiser**, puis **rendre la lecture exacte**.

La direction D vise donc le registre d'un bon cabinet de cardiologie :

- une lumière douce, de l'ordre et de la précision ;
- aucune dramatisation ;
- aucun gadget.

**Signature visuelle.**

- **Le « trait de vie »** : une seule ligne d'ECG pêche, fine. Elle sert de logo, de séparateur d'étapes et d'indicateur actif.
- **Un cœur 3D**, sculpté et mat. Il sert à *expliquer* : chaque zone renvoie à une partie de l'onde ECG.

## 2. Moodboard et principes

**Moodboard en mots**

- matière : porcelaine mate, papier ECG millimétré, lin bleu-gris ;
- lumière : lumière du nord dans une salle de consultation ;
- typographie : IBM Plex, pour une rigueur technique restée humaine.

**Principes**

| # | Principe | Traduction concrète |
|---|---|---|
| 1 | **Une seule chose importante par écran** | Un CTA principal par écran (« Importer mon ECG », « Ajouter une mesure »). Le reste est secondaire ou masqué dans un dépliant. |
| 2 | **La couleur signale, elle ne décore pas** | L'ambre ne sert qu'à « À vérifier avec un médecin ». Le rouge ne sert qu'au 190. |
| 3 | **Des chiffres lisibles** | Chiffres tabulaires. Unités séparées du nombre. Repères nommés sur les graphiques (« Zone de repos habituelle »). |
| 4 | **Dire ce qu'on fait ensuite** | Chaque résultat se termine par « Ce que je fais maintenant », en étapes numérotées. |
| 5 | **Le conditionnel médical** | « aurait repéré », « pourrait évoquer ». Jamais de diagnostic. Badge « Données de démonstration fictives ». |
| 6 | **Le mouvement explique** | Battement à 60 bpm, transitions de caméra de 520 ms. Tout se coupe avec `prefers-reduced-motion`. |

## 3. Palette et typographie

On garde la palette de la direction B (brume, ardoise, pêche), répartie en 60-30-10.

| Rôle | Part | Jeton | Clair | Sombre |
|---|---|---|---|---|
| Fonds, surfaces | 60 % | `mist-25…300` | `#F3F6F9` / `#FFFFFF` | `#0D1626` / `#15233A` |
| Structure, texte, action principale | 30 % | `slate-300…900` | `#3A5A86` (bouton), `#15243A` (texte) | `#9DB9E3` |
| Accent : trait de vie, cœur, sélection | 10 % | `peach-100…700` | `#F2A283`, encre `#9E4F33` | `#F2A283` |
| « À vérifier avec un médecin » uniquement | — | `amber-100/600/800` | `#FBEFD6` / `#774D05` | idem, adapté |
| Urgence 190 uniquement | — | `red-100/700` | `#B3261E` | idem, adapté |
| Succès discret (enregistré) | — | `green-100/700` | `#22654A` | idem, adapté |

Les combinaisons texte/fond atteignent au moins **4,5:1** (AA). axe-core le confirme : 0 violation de contraste en clair et en sombre.

**Typographie : IBM Plex Sans (400, 500, 600)**

- Police auto-hébergée via `@fontsource`, sans CDN.
- `font-feature-settings: "tnum", "ss02"` pour les chiffres.

| Jeton | Taille | Usage |
|---|---|---|
| display | 56 px | titre de l'accueil |
| h1 | 36 px | titres de page |
| h2 / h3 | 24 / 19 px | sections, cartes |
| **body** | **18 px** | texte courant (le seuil est 17 px) |
| small | 17 px | texte secondaire |
| meta | 15 px | étiquettes uniquement, jamais une phrase entière |
| mesure | 40 px | valeur principale d'une mesure |

**Autres jetons**

- Espacement : grille de 8 px (`s-1` à `s-12`).
- Rayons : 8 / 12 / 16 px.
- Élévation : 4 niveaux (`e-0` à `e-3`).
- Mouvement : 140 / 240 / 480 ms.

**Préférences d'affichage** (dans `Moi` et dans l'icône de réglages)

- taille du texte : normal, grand, très grand ;
- thème : clair, sombre, système ;
- mouvement réduit ;
- **Lecture facile** : texte plus grand, contraste renforcé, secondaire masqué, cibles de 56 px.

## 4. Les cinq écrans

| Écran | Rôle | Capture |
|---|---|---|
| **Accueil public** | Promesse, explorateur du cœur 3D, pipeline en 6 étapes, protection des données | [ordinateur](captures/01-accueil-ordinateur-clair.webp) · [mobile](captures/01-accueil-mobile-clair.webp) |
| **Aujourd'hui** | Prochaine étape, mesures du jour, rappel de traitement, raccourcis | [ordinateur](captures/02-aujourdhui-ordinateur-clair.webp) · [mobile](captures/02-aujourdhui-mobile-clair.webp) |
| **Parler à CorIA** | Conversation, suggestions, dictée, indicateur d'écriture, erreur | [ordinateur](captures/03-coria-ordinateur-clair.webp) · [conversation](captures/12-chat-ecrit.webp) |
| **Résultat ECG** | Badge ambre, phrase claire au conditionnel, « Ce que je fais maintenant », tracé sur papier ECG, tableau des mesures, détails dépliables | [ordinateur](captures/04-resultat-ordinateur-clair.webp) · [mobile](captures/04-resultat-mobile-clair.webp) · [analyse en cours](captures/16-analyse-en-cours.webp) |
| **Mon suivi** | Période (7 jours, 30 jours, 3 mois), pouls / tension / poids avec repères, comparaison, historique ECG, ajout de mesure validé | [ordinateur](captures/05-suivi-ordinateur-clair.webp) · [valeur élevée](captures/14-modale-valeur-elevee.webp) · [erreur](captures/13-modale-erreur.webp) |

**États couverts**

- vide ([capture](captures/15-etat-vide.webp)), chargement en squelettes ([capture](captures/15-etat-chargement.webp)), erreur avec « Réessayer » ([capture](captures/15-etat-erreur.webp)) ;
- succès (toast) et désactivé ;
- focus visible ;
- valeur extrême : avertissement ambre et rappel du 190.

## 5. Démo 3D

**Cœur procédural** (`Heart3D.jsx`)

- Three.js, @react-three/fiber et drei, sans modèle externe ni CDN.
- Le corps ventriculaire est une sphère déformée : effilement continu et sillon, couleurs par sommet pour le ventricule droit et le ventricule gauche.
- Les oreillettes, l'aorte et les vaisseaux sont des tubes à extrémités arrondies.
- Matériau physique mat : rugosité 0,46, sheen, léger vernis.
- **Battement** : 60 bpm en « lub-dub » (deux gaussiennes), amplitude maximale de 3 %, soit sous la limite de 4 %. Rotation très lente.

**Zones cliquables** : nœud sinusal, oreillette droite, oreillette gauche, ventricule droit, ventricule gauche.

- Un clic sur le modèle *ou* sur la liste de boutons HTML déclenche une transition de caméra de 520 ms (easeInOutCubic).
- Les autres zones s'estompent.
- Un panneau HTML s'ouvre avec deux phrases et l'onde ECG associée, où P, QRS ou T est mis en évidence.
- « Revenir à la vue d'ensemble » ramène la caméra.
- Captures : [ventricule gauche](captures/10-coeur-ventricule-gauche.webp), [nœud sinusal](captures/11-coeur-noeud-sinusal.webp).

**Accessibilité**

- Le canvas est `aria-hidden`.
- Toute l'interaction passe par des boutons HTML avec `aria-pressed`.
- Le panneau est annoncé en `aria-live`.
- Sans mouvement : pas de battement, caméra instantanée.

**Performance**

- `dpr [1,2]`.
- Rendu en continu seulement quand c'est visible : `frameloop` passe à `never` hors écran (IntersectionObserver) et quand l'onglet est caché (`visibilitychange`), puis à `demand` si le mouvement est réduit.
- Ombres de contact calculées une seule fois (`frames=1`).
- Éclairage local (Lightformers), sans HDR téléchargé.

**Chargement (D28)**

- Le module 3D est chargé à part (lazy), au premier geste ou après 6 s d'inactivité.
- En attendant, une **affiche WebP transparente** de 20 Ko s'affiche.
- Sur mobile ou sur un appareil faible, on garde l'affiche et un bouton « Voir le cœur en 3D » ([capture](captures/18-accueil-mobile-repli.webp)).
- Sans WebGL, l'affiche reste et l'explorateur fonctionne quand même.

## 6. Clair et sombre

| | Clair | Sombre |
|---|---|---|
| Accueil | [capture](captures/01-accueil-ordinateur-clair.webp) | [capture](captures/01-accueil-ordinateur-sombre.webp) |
| Aujourd'hui | [capture](captures/02-aujourdhui-ordinateur-clair.webp) | [capture](captures/02-aujourdhui-ordinateur-sombre.webp) |
| Résultat | [capture](captures/04-resultat-ordinateur-clair.webp) | [capture](captures/04-resultat-ordinateur-sombre.webp) |
| Suivi | [capture](captures/05-suivi-ordinateur-clair.webp) | [capture](captures/05-suivi-ordinateur-sombre.webp) |

Le sombre n'est pas un simple négatif :

- fond bleu nuit `#0D1626` plutôt que noir ;
- bouton principal éclairci (`#9DB9E3` sur texte sombre) ;
- pêche inchangé ;
- ambre et rouge recalibrés pour garder l'AA.

## 7. Mobile, tablette et ordinateur

| Largeur | Navigation | Mise en page |
|---|---|---|
| moins de 600 px | 5 onglets en bas, « Urgence 190 » toujours dans l'en-tête | une colonne, CTA pleine largeur, modales en feuille du bas |
| 600 à 1023 px | rail de 112 px | grilles à 2 colonnes |
| 1024 px et plus | barre latérale de 280 px avec profil | colonne de contenu et colonne d'appoint, chat limité à 720 px |

- Chaque écran a 6 captures : 3 formats × 2 thèmes (`captures/0N-*-{mobile,tablette,ordinateur}-{clair,sombre}.webp`).
- Lecture facile : [capture mobile](captures/17-lecture-facile-mobile.webp).

## 8. Audits et corrections

Les captures ont été produites avec Playwright (`frontend/design/captures-d.mjs`, 41 captures).

**Première revue critique — corrigé**

- Cœur rogné en vue rapprochée et oreillettes grises → recadrage de la caméra et matériaux revus.
- Vide dans le hero sur ordinateur → explorateur intégré à la colonne de droite.
- Titre genré → reformulé de façon neutre.
- Suggestions du chat masquées par la zone de saisie → zone de saisie collante avec réserve.
- Graphiques déformés et données de comparaison incohérentes → SVG au pixel près (ResizeObserver), comparaison calculée à partir des données.
- « ? » orphelin et titre de résultat trop long → espaces insécables, titre raccourci.
- Étiquette « II » superposée sur le tracé → déplacée.
- Bouton « Démo » qui recouvrait le contenu → masqué en capture, décalé sinon.

**Deuxième revue critique — corrigé**

- Barres des graphiques larges de 280 px → collision de classe `.barre` avec la barre latérale ; renommée `g-barre`.
- Caméra de zone trop proche → recul ×1,45.
- Pas de cœur dans le premier écran mobile → vignette ajoutée.
- Violation axe `scrollable-region-focusable` sur le tracé → région focusable et nommée.
- Performance mobile du Résultat (85) → `content-visibility` et contenu des dépliants créé à l'ouverture.
- Dernière passe : « Urgence 190 » passait sur deux lignes puis débordait en Lecture facile sur 390 px → sous 420 px avec un grand texte, seuls l'icône et « 190 » restent ; le nom accessible reste « Urgence 190 : appeler ».

**Résultats finaux**, mesurés sur le build de production de la maquette :

| Écran | Lighthouse perf. ordinateur | Lighthouse perf. mobile |
|---|---|---|
| Accueil | 100 | 96 |
| Aujourd'hui | 100 | 97 |
| Parler à CorIA | 100 | 97 |
| Résultat ECG | 100 | 94 |
| Mon suivi | 100 | 95 |

- Accessibilité Lighthouse : **100** partout. Bonnes pratiques : **100** partout.
- axe-core (WCAG 2.2 A/AA) : **0 violation** sur 64 combinaisons (écrans × formats × thèmes × états).
- Console : aucune erreur.
- Clavier : ordre de focus logique, focus visible, piège de focus dans les modales, Échap pour fermer, focus ramené sur le h1 à chaque changement de route.

## Limites techniques

1. **Skill `frontend-design` indisponible.** La méthode a été appliquée à la main.
2. **Cœur procédural**, et non un modèle anatomique CC0. Il est stylisé, pas anatomiquement exact, ce qui est voulu pour un public non médical. Un modèle `.glb` pourra le remplacer plus tard sans changer l'API des zones.
3. **Maquette séparée.** Les données de suivi sont fictives (badge visible), le chat est simulé et il n'y a pas d'appel au backend. Le branchement se fait à l'étape d'implémentation.
4. **3D mesurée en headless avec SwiftShader** (rendu logiciel). Les chiffres sur un vrai GPU mobile restent à confirmer sur un appareil réel.
5. **Le module Heart3D pèse environ 1 Mo (270 Ko gzip)**, à cause de three.js. Il est chargé à part et jamais sur le chemin critique.
6. **Une seule affiche statique** pour les deux thèmes : fond transparent, lisible sur les deux, mais l'éclairage n'est pas adapté au sombre.
7. **Pas d'interface arabe (RTL)** dans cette maquette, et le RTL n'a pas été testé.
