# Audit de l'interface actuelle

Captures : `docs/design/avant/`, 18 écrans en mobile (390 px) et en ordinateur (1440 px). Elles sont générées par `npx playwright test -c playwright.design.config.js` (données simulées, LLM simulé).

En une phrase : l'interface est **correcte techniquement** (axe-core sans erreur, Lighthouse accessibilité 100), mais elle **ne rassure pas**. Elle crie l'urgence en permanence, empile les boutons et ressemble à un back-office administratif.

---

## Problèmes transversaux (sur tous les écrans)

1. **Le rouge est partout.**
   - Le bandeau « Urgence : douleur dans la poitrine… » est rouge vif, en haut de **chaque page**, y compris l'accueil public. Sur mobile, il occupe environ 80 px avant même le logo.
   - La carte « Votre ECG est attendu » est rose à bordure rouge, comme une alerte.
   - Les sur-titres (« CARDIOLOGIE · INTELLIGENCE… », « CE QUE FAIT CORIA ») sont rouges, et le cœur 3D est rouge sang brillant.
   - Résultat : le patient inquiet reçoit un signal d'alarme avant d'avoir lu un mot. C'est exactement l'inverse de « apaiser d'abord ».
2. **Bleu marine plus blanc pur plus gris froid**, la palette par défaut d'un template administratif. Rien n'est chaud, rien n'évoque le soin.
3. **L'en-tête est surchargé.**
   - En connecté sur ordinateur : 8 entrées de navigation (Tableau de bord, Assistant, Mon ECG, Journal, Chronologie, Fiche urgence, Profil, Se déconnecter), plus Lecture facile, A-/A/A+ et le thème, soit **13 contrôles** sur deux lignes.
   - Sur mobile : un menu hamburger, plus 5 boutons de réglage toujours visibles au-dessus du contenu.
   - Les réglages d'affichage, qui servent une fois, ont la même place que la navigation, qui sert tout le temps.
4. **Le texte est trop petit et trop dense.**
   - Sur ordinateur, beaucoup de textes secondaires (légendes, sources, dates, aides) font environ 13–14 px, et les lignes atteignent environ 110 caractères (texte des cartes de l'accueil, consentements).
   - Les chiffres zéro barrés de la police (« 09/12 », « 190 ») sont peu familiers pour un public âgé.
5. **La forme ne varie pas.**
   - Toutes les cartes sont identiques : blanc, bordure grise d'1 px, rayon d'environ 12 px.
   - Aucune hiérarchie visuelle : un résumé de résultat, un champ de profil et une mesure absente ont exactement le même poids.
6. **Il n'y a pas d'action principale.**
   - Sur le tableau de bord : 3 grands boutons pleine largeur (Parler à CorIA, Importer mon ECG, Ma fiche urgence), plus 3 boutons dans les cartes, plus « Préparer ma consultation ».
   - Cela fait **7 boutons de même poids**, et « Importer mon ECG » apparaît 3 fois sur l'écran.
7. **Aucun mouvement de « vie » et aucune illustration douce.** Les états vides sont du texte gris (« Aucun symptôme noté. »), sans aide visuelle ni action mise en avant.
8. **Pied de page et bandeau d'urgence redondants.** Le 190 est répété 3 à 4 fois par page (bandeau, pied de page, carte, texte d'aide), ce qui en banalise le sens.

---

## Écran par écran

### Accueil public (`01`)
- Le cœur 3D est **rouge sang, brillant, anatomiquement massif**. Il est anxiogène, et pas « doux ».
- Le hero contient **deux** boutons presque de même poids : le second, « J'ai déjà un compte », est encadré et aussi large.
- Les trois « piliers » forment une rangée de 3 cartes identiques avec icône en pastille : le motif le plus « template SaaS » qui soit.
- « En 3 étapes » : les grands numéros rouges « 01 02 03 » sont aussi du template.
- La section « Transparence » est une liste à puces de 5 lignes denses : on ne la lit pas.
- **Il n'y a pas de frise du pipeline** (ECG → prétraitement → classification → explication → LLM → compte rendu) alors que c'est la promesse du produit.
- Sur mobile, la page fait 4 300 px : les cartes empilées ne respirent pas.

### Connexion et inscription (`02`, `03`)
- La moitié gauche est un **papier millimétré rose et bleu** avec un petit texte flottant au milieu d'un grand vide. On dirait un écran inachevé. Le petit point rouge isolé en bas à gauche ressemble à un bug.
- Inscription : formulaire long d'un seul bloc (5 champs et 2 consentements de 6 lignes chacun). Ce n'est pas un parcours guidé.
- Les consentements sont des paragraphes de petit texte gris : difficiles à lire pour une personne âgée.

### Tableau de bord (`04`, `07`, `14`)
- Le haut de l'écran ne dit pas **quoi faire** : la carte rose « Votre ECG est attendu », puis « Bonjour Sara », puis 3 boutons pleine largeur, puis 3 cartes.
- « Évolution de mes mesures » affiche 3 cartes vides « Pas encore de valeur mesurable » : de l'espace perdu qui fait « cassé ».
- La chronologie récente est une liste de liens soulignés, avec une ligne verticale mal alignée sur les puces.
- Sur mobile, environ 2 000 px de défilement ; la seule action utile se trouve en haut, noyée.

### Chat (`05`, `06`, `18`)
- **Bug visuel :** sur ordinateur comme sur mobile, quand on fait défiler, le bandeau rouge « Urgence » **recouvre le titre** « Assistant CorIA » et les boutons (bandeau collant).
- La colonne de conversation est coincée à droite d'une colonne « Mes consultations » à moitié vide ; les bulles font environ 60 % de la largeur, avec un texte de 14 px.
- Chaque réponse affiche une ligne de sources « Manuel MSD (Merck), version professionnelle… » en gris : du bruit pour le patient.
- La barre « Avancement de l'orientation » et ses 7 pastilles font penser à un formulaire administratif.
- Sur mobile, la carte rouge « Votre ECG est attendu » est **répétée au-dessus du chat**, et la saisie se trouve 1 500 px plus bas.
- Il n'y a pas d'avatar, pas d'indicateur d'écriture. Le bouton micro (36 px) est plus petit que la cible tactile minimale de 48 px.
- **Urgence 190 (`18`) :** l'alerte n'est **pas plein écran**. C'est un bloc rouge au milieu de la page, avec le chat encore visible et cliquable en dessous, et 4 consignes au lieu de 3.

### Import ECG (`08`, `09`)
- C'est l'écran le plus réussi (étapes 1-2-3, zone de dépôt), mais :
  - la carte rouge « Votre ECG est attendu » est encore répétée en haut ;
  - la zone de dépôt est petite (environ 380 × 140 px), grise et pointillée, pas accueillante ;
  - l'aide « Quel fichier demander ? » est un `<details>` minuscule ;
  - **pendant l'analyse, rien ne montre les étapes du pipeline** : le bouton se contente d'attendre.
- Il manque le bouton « Retour » entre les étapes (seulement « Changer de fichier »).

### Résultat ECG (`10`)
- La première chose lue est un **bandeau jaune « qualité limitée »**, avant même la phrase-résumé.
- La phrase-résumé est en gras, avec du jargon (« Infarctus du myocarde (signes évocateurs) »), suivie d'une liste de mesures « non mesurable — non mesurable (référence : −30° à +90°) » : illisible pour un patient.
- Trop de blocs empilés de même poids : En bref, avertissement, encadré bleu, « Demander à CorIA de m'expliquer », Mon tracé, Vue 3D, Détails, Explication rédigée par l'IA. **Deux** boutons font presque la même chose (« Demander à CorIA de m'expliquer » et « Expliquer mes résultats avec l'IA »).
- Il n'y a pas de section « Ce que je dois faire maintenant ».
- Le tracé (papier rose et bleu, 12 dérivations) est dense et technique dès le premier écran au lieu d'être replié.

### Comparaison (`11`)
- **Introuvable depuis la navigation** : on n'y accède que par un bouton dans la page résultat ou dans le tableau de bord (et seulement si 2 mesures existent).
- Le tableau compare 9 lignes dont 6 « non mesurable ». Les sélecteurs de date sont des `<select>` natifs avec dates et heures identiques, impossibles à distinguer.

### Journal (`12`)
- Le bandeau rouge « Douleur dans la poitrine… n'écrivez pas » est en tête : anxiogène au moment où l'on veut simplement noter.
- Le formulaire est correct, mais l'état vide « Aucune entrée. » est austère.

### Chronologie (`13`)
- Liste plate de liens soulignés, sans regroupement par jour, avec la ligne verticale décalée par rapport aux pastilles.
- Les pastilles rouges des « Résultat d'ECG » ressemblent à des alertes.

### Profil (`15`)
- Une seule longue page : santé (7 champs), consentements, données, et un bouton rouge **« Supprimer mon compte » au même niveau que « Exporter »**. C'est risqué et anxiogène.
- Les réglages d'affichage ne sont pas ici, mais dans l'en-tête.

### Fiche urgence (`16`)
- Elle est utile, mais avec 5 cartes « Non renseigné » sur fond blanc et des étiquettes rouges, elle fait formulaire vide. Il n'y a aucune invitation claire à la compléter.

### Page introuvable (`17`)
- Un titre et un lien. Pas d'illustration, pas de retour vers « Aujourd'hui ».

---

## Fonctionnalités : présentes et faciles à trouver ?

| Fonctionnalité | Présente | Trouvable (clics depuis l'accueil connecté) | Constat |
|---|---|---|---|
| Tableau de bord | Oui | 0 | Surchargé ; ne s'adapte que partiellement à la situation (la carte « ECG attendu » apparaît, mais sans « résultat non lu »). |
| Chronologie | Oui | 1 (navigation) | Masquée en mode Lecture facile (`hide-easy`). |
| Comparaison de deux ECG | Oui | 2, **via un bouton caché** | Absente de la navigation ; il n'existe **aucune page « Mes ECG »** listant les examens. « Mon ECG » mène directement à l'import. |
| Journal de symptômes | Oui | 1 | Masqué en Lecture facile. |
| Fiche « Préparer ma consultation » | Partielle | 1 | C'est un simple bouton de téléchargement PDF : aucun parcours de préparation (questions à poser, symptômes à résumer). |
| Fiche urgence | Oui | 1 | Correcte, peu engageante quand elle est vide. |
| Gestion des données et consentements | Oui | 2 (Profil, puis défiler) | Au bas d'une longue page ; la suppression du compte est mise en avant au même niveau que l'export. |
| Réglages d'affichage | Oui | 0 (en-tête) | Toujours visibles, ils encombrent l'en-tête ; ils ne sont pas regroupés dans « Moi ». |
| Respiration guidée | **Non** | — | À créer. |
| Constantes (tension, FC, poids) | **Non** | — | À créer (backend et front). |
| Rappels de traitement | **Non** | — | À créer (backend et front). |
| Comprendre mon cœur | **Non** | — | À créer (la base `knowledge/*.md` existe). |
| Premier lancement guidé | **Non** | — | Après l'inscription, l'utilisateur arrive directement sur le tableau de bord. |

---

## Où l'utilisateur se perd

1. **Après l'inscription** : rien n'explique ce que CorIA peut faire ni par où commencer.
2. **« Mon ECG »** mène à l'import, pas à mes ECG. Où sont mes anciens résultats ? Il faut passer par la chronologie.
3. **Sur le résultat** : par où commencer la lecture ? Avertissement, résumé, jargon, tracé, 2 boutons d'explication.
4. **En Lecture facile**, journal et chronologie disparaissent de la navigation : on perd des fonctions au lieu de les simplifier.
5. **Le 190 est partout**, donc il n'est plus nulle part : quand une vraie urgence survient, l'alerte n'est pas plus visible que le bandeau permanent.
