# Comprendre le code de CorIA : frontend et backend

Document de référence du code présent dans le projet le 23 octobre 2026.

## 1. Objectif et fonctionnalités réelles

CorIA est un prototype d’espace patient orienté santé cardiaque. Il associe une interface React, une API Python et un assistant conversationnel appelé via Groq.

Le patient peut consulter le site public, ouvrir un espace de démonstration, discuter avec l’assistant, retrouver ses discussions, enregistrer un dossier santé et conserver des documents PDF dans son navigateur.

Il faut distinguer les fonctionnalités disponibles des évolutions annoncées :

| Fonctionnalité | État dans ce code |
|---|---|
| Conversation avec une IA | Disponible si le backend et la clé Groq fonctionnent |
| Recherche dans des connaissances locales | Disponible dans le parcours du chat |
| Détection de certaines formulations d’urgence | Disponible par règles et consigne au modèle |
| Historique et dossier santé | Enregistrés localement dans le navigateur |
| Dépôt, aperçu et téléchargement de PDF | Disponibles localement |
| Analyse automatique d’un ECG | Aucun modèle d’analyse connecté |
| Création de compte et authentification | Formulaires de démonstration uniquement |
| Base de données serveur et synchronisation | Absentes |

Ce document décrit le comportement du logiciel ; les mécanismes de triage ne constituent pas une validation clinique.

## 2. Architecture générale

```text
Navigateur du patient — React
  ├── Site public et formulaires de démonstration
  ├── Espace patient
  ├── localStorage : discussions et dossier
  └── IndexedDB : fichiers PDF
           |
           | HTTP / JSON pour la conversation
           v
Serveur Python — FastAPI
  └── Une instance MedicalChat par session
        ├── Historique en mémoire
        ├── Règles de détection d’urgence
        ├── Recherche BM25 dans coria/knowledge/*.md
        └── Appel au modèle via Groq
```

Le frontend de développement utilise normalement le port 5173. Le backend écoute sur le port 8000. Les PDF et le dossier santé ne sont pas envoyés au backend par le code actuel. Les messages de conversation, avec leur contexte récent, peuvent être transmis à Groq.

## 3. Organisation des fichiers

```text
CorIA-main/
├── .env                         Configuration locale, dont la clé Groq
├── .gitignore                   Fichiers exclus du suivi Git
├── modele_sujet.md              Document de cadrage
├── SOURCES (2).md               Document de sources du projet
├── pytest.ini                   Configuration des tests Python
├── coria/
│   ├── __init__.py              Marqueur du paquet Python
│   ├── api.py                   Routes HTTP FastAPI
│   ├── knowledge/
│   │   ├── douleur_thoracique.md
│   │   ├── ecg.md
│   │   └── palpitations.md
│   └── triage/
│       ├── __init__.py
│       ├── chat.py              Assistant conversationnel actif dans l’API
│       ├── rag.py               Recherche documentaire locale
│       ├── rules.py             Détection d’urgence et moteur à questionnaire
│       ├── questions.yaml       Questions du moteur à questionnaire
│       └── naturalize.py        Reformulation optionnelle via Ollama
├── tests/
│   └── test_triage.py           Tests du moteur de règles
└── frontend/
    ├── index.html              Page HTML qui accueille React
    ├── package.json            Dépendances et commandes npm
    ├── package-lock.json       Versions résolues des dépendances npm
    ├── vite.config.js          Configuration Vite et plugin React
    ├── PATIENT-PORTAL.md        Notes sur l’espace patient
    ├── public/                 Images et ressources publiques
    ├── src/
    │   ├── main.jsx            Démarrage de React
    │   ├── Website.jsx         Site public, formulaires et navigation publique
    │   ├── Website.css         Styles du site public
    │   ├── publicRoutes.js     Choix des routes et validation d’inscription
    │   ├── publicRoutes.test.js
    │   ├── App.jsx             Espace patient et appels API
    │   ├── App.css             Styles de l’espace patient
    │   ├── index.css           Styles globaux
    │   ├── storage.js          Accès aux PDF dans IndexedDB
    │   ├── suggestions.js      Suggestions de réponses côté interface
    │   ├── suggestions.test.js
    │   └── assets/             Ressources importables depuis le code
    └── dist/                   Résultat généré par la compilation
```

`node_modules`, `dist` et `__pycache__` contiennent des dépendances ou des fichiers générés. Ils ne constituent pas la logique métier à modifier en priorité.

## 4. Frontend : démarrage et navigation

### 4.1 `index.html` et `main.jsx`

`index.html` contient une balise `<div id="root"></div>` et charge `src/main.jsx`. Ce fichier importe les styles globaux, crée la racine React et affiche `Website` :

```jsx
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Website />
  </StrictMode>,
)
```

React construit l’interface dans `root`. `StrictMode` ajoute des vérifications pendant le développement ; il peut notamment réexécuter certains effets pour mettre en évidence des problèmes de nettoyage.

### 4.2 `Website.jsx`

Ce fichier contient quatre composants principaux :

| Composant | Responsabilité |
|---|---|
| `Brand` | Afficher le logo et le lien vers l’accueil |
| `Landing` | Présenter la solution, le parcours ECG, les étapes et la FAQ |
| `Auth` | Afficher la connexion ou l’inscription de démonstration |
| `Website` | Sélectionner la page publique ou monter l’espace patient |

`Landing` utilise un état `menuOpen` pour le menu mobile. Les sections disposent d’identifiants comme `fonctionnalites` et `analyse-ecg`, qui permettent de faire défiler la page avec des ancres. Les questions fréquentes utilisent les éléments HTML `details` et `summary`.

`Website` lit `window.location.hash`, écoute `hashchange`, met à jour le titre du document et gère le défilement. Aucun routeur externe n’est installé pour ce mécanisme.

### 4.3 `publicRoutes.js`

`publicRoute(hash)` retire le caractère `#`, ignore la partie après `?` pour choisir la route et retourne une catégorie de page.

| Fragment d’URL | Valeur retournée | Affichage |
|---|---|---|
| `#/` ou route inconnue | `landing` | Accueil |
| `#/connexion` | `login` | Connexion |
| `#/inscription` | `signup` | Inscription |
| `#/espace` | `patient` | Espace patient |
| `#/espace/ecg` | `patient` | Espace patient, bibliothèque ECG |

`Website` détermine ensuite la page initiale de `App`. La valeur exacte `#/espace/ecg` sélectionne `ecg`, sinon la page initiale est `home`.

La propriété `key={hash}` demande à React de recréer `App` lorsque ce fragment change. Les données déjà sauvegardées sont alors relues depuis le navigateur.

### 4.4 Les formulaires de démonstration

`Auth` utilise `FormData` pour lire les champs. La validation HTML contrôle notamment les champs obligatoires et le format de l’adresse e-mail. Pour l’inscription, `validateSignup()` vérifie une longueur minimale de huit caractères et l’égalité entre le mot de passe et sa confirmation.

Après validation, un message explique que l’authentification n’est pas connectée. Les champs de mot de passe sont vidés. Aucun compte, jeton ou session utilisateur authentifiée n’est créé et aucun identifiant n’est envoyé à l’API. L’espace patient reste accessible par son URL de démonstration.

## 5. Frontend : fonctionnement de `App.jsx`

### 5.1 État React

`App` centralise les pages internes et une grande partie de leur logique.

| État | Contenu |
|---|---|
| `page` | Page interne : accueil, chat, historique, ECG ou profil |
| `chats` | Discussions conservées côté navigateur |
| `active` | Identifiant local de la discussion sélectionnée |
| `profile` | Dossier santé enregistré |
| `draft` | Texte en cours de saisie |
| `loading` | Attente d’une réponse du chat |
| `documents` | Documents chargés depuis IndexedDB |
| `uploading` | Dépôt de fichiers en cours |
| `search` | Recherche dans les discussions |
| `notice`, `storageError` | Messages d’information ou d’erreur |
| `preview` | Document et URL temporaire de son aperçu |
| `saved` | Confirmation d’enregistrement du profil |

`useState` permet de modifier ces valeurs et de déclencher un nouvel affichage. Exemple : `setDraft('')` vide le champ du message.

`useRef` conserve des références aux éléments HTML et à une valeur `busy`. Cette dernière bloque immédiatement les envois concurrents sans attendre le prochain affichage React.

Les principaux `useEffect` sauvegardent les discussions et le profil, chargent les PDF au montage, font défiler la conversation et ouvrent la fenêtre d’aperçu. Le nettoyage de l’effet d’aperçu libère l’URL temporaire avec `URL.revokeObjectURL()`.

### 5.2 Structure d’une discussion

`createChat()` crée une structure de cette forme :

```js
{
  id: crypto.randomUUID(),
  date: new Date().toISOString(),
  title: 'Nouvelle discussion',
  messages: [{ role: 'assistant', text: WELCOME }],
  session: null,
  alert: null
}
```

`id` est l’identifiant local. `session` recevra l’identifiant attribué par le backend. Le message d’accueil `WELCOME` est ajouté par le frontend ; il n’est pas une réponse générée par Groq.

`updateChat(id, fn)` modifie une discussion avec `map()` et crée de nouveaux objets plutôt que de modifier directement l’état existant. C’est le principe de mise à jour utilisé par React dans ce fichier.

### 5.3 Navigation interne

- `newChat()` crée une discussion, la sélectionne et ouvre le chat.
- `openChat(id)` ouvre une discussion existante.
- `go(target)` change de page et crée une discussion si l’utilisateur ouvre le chat sans discussion active.

La navigation interne repose sur `page`. Elle ne crée pas une route publique différente pour chaque écran du portail.

### 5.4 Appels réseau : `request()`

L’adresse du backend est définie par :

```js
const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000';
```

`request(path, options)` appelle `fetch()`, utilise le type de contenu JSON, prévoit un délai de 60 secondes, lève une erreur si le statut HTTP signale un échec et lit la réponse avec `response.json()`.

`VITE_API_URL` est une configuration publique du frontend. Une clé secrète Groq doit rester dans l’environnement Python, jamais dans une variable frontend `VITE_*`.

### 5.5 Envoi d’un message : `send()`

Le déroulement exact est le suivant :

1. Supprimer les espaces en début et fin de texte.
2. Refuser un message vide, trop long, sans discussion active ou envoyé pendant un autre envoi.
3. Activer `busy` et `loading`, puis vider la saisie.
4. Ajouter immédiatement le message utilisateur à la discussion locale.
5. Utiliser les 65 premiers caractères du premier message utilisateur comme titre.
6. Créer une session serveur si `chat.session` est vide.
7. Envoyer le message au serveur avec cet identifiant de session.
8. Ajouter la réponse, ses sources et son éventuelle alerte à l’état React.
9. Gérer les erreurs et rendre le champ de saisie disponible dans `finally`.

La réponse est reçue en une fois : ce code n’implémente pas de diffusion progressive des tokens.

Une erreur HTTP 404 est interprétée comme une session expirée. L’interface conserve l’historique local et propose une nouvelle discussion. Une autre erreur affiche un message de connexion et un bouton permettant de renvoyer le texte. Ce renvoi utilise à nouveau `send()` et peut ajouter un nouveau message utilisateur à l’historique local.

### 5.6 Affichage du chat et suggestions

Les messages sont parcourus avec `map()`. Leur rôle détermine le style. Les doubles sauts de ligne séparent les paragraphes ; la réponse n’est pas traitée par un moteur de rendu Markdown.

Les sources sont affichées comme une liste de noms. Une alerte active ajoute un bandeau et un lien téléphonique configuré sur `190`.

`suggestionsFor()` dans `suggestions.js` repère la dernière question, normalise les accents et recherche des mots comme « depuis », « traitement », « effort » ou « antécédent ». Il retourne des propositions prédéfinies. Cliquer sur une proposition remplit le champ ; le patient peut la modifier avant l’envoi.

Les suggestions ne prennent aucune décision médicale. Elles sont masquées pendant le chargement, en présence d’une alerte ou après un message d’erreur.

### 5.7 Historique des discussions

L’historique ne montre que les discussions contenant au moins un message utilisateur. La recherche examine le texte des messages sans distinguer les majuscules des minuscules.

`removeChat()` demande une confirmation, supprime la discussion locale et tente de supprimer sa session serveur. L’échec de cette dernière requête est ignoré : la suppression locale a déjà eu lieu.

### 5.8 Dossier santé

Le formulaire contient le prénom, la date de naissance, un contact, son téléphone, les antécédents, les traitements, les allergies et les notes.

À la soumission, `Object.fromEntries(new FormData(...))` transforme les champs en objet. Le code sauvegarde cet objet dans `localStorage`, actualise `profile` et affiche une confirmation. Les champs sont facultatifs. Le dossier n’est pas injecté dans le contexte de `MedicalChat`.

## 6. Documents PDF et `storage.js`

`upload(files)` traite chaque fichier sélectionné ou déposé. Il vérifie :

1. Une extension `.pdf`.
2. Une taille maximale de `15 * 1024 * 1024` octets.
3. Les cinq premiers caractères du fichier, qui doivent être `%PDF-`.

Cette vérification est un contrôle de format élémentaire, pas une analyse complète du contenu du PDF.

Le document enregistré contient un identifiant, un nom, une taille, une date et l’objet `File` lui-même.

`documentsDB(operation, value)` ouvre la base IndexedDB `coria-patient`, version 1. Au premier accès, il crée le magasin `documents`, dont la clé est `id`.

| Opération | Effet |
|---|---|
| `getAll` | Lire tous les documents, triés du plus récent au plus ancien |
| `put` | Enregistrer un document |
| `delete` | Supprimer un document par son identifiant |

Les lectures utilisent une transaction `readonly`, les écritures une transaction `readwrite`. Une promesse permet d’attendre la fin de l’opération avec `await`. La connexion à la base est fermée dans `finally`.

L’aperçu crée une URL locale temporaire vers le fichier et l’affiche dans un `iframe` à l’intérieur d’un `dialog`. Le même fichier peut être téléchargé. Aucun endpoint d’import PDF ou d’analyse ECG n’existe dans `api.py`.

## 7. Styles et ressources

`index.css` définit les règles communes : polices, couleurs générales, marges, focus clavier, texte réservé aux lecteurs d’écran et lien d’évitement. Les polices Google Fonts disposent de polices système de remplacement.

`Website.css` définit la présentation du site public et des formulaires. `App.css` définit celle du portail : navigation latérale, cartes, conversation, documents, profil et aperçu. Les règles adaptatives ajustent les dispositions aux tailles d’écran.

Le composant `Icon`, exporté depuis `App.jsx`, centralise les icônes SVG utilisées par le portail et le site public. Les images de `public/images` sont accessibles directement par des chemins comme `/images/coria.png`.

Les attributs `aria-*`, les labels, les états de focus, les zones `role="alert"` ou `role="status"` et le journal de conversation améliorent l’utilisation au clavier et avec des technologies d’assistance.

## 8. Backend : l’API FastAPI

### 8.1 Configuration de `api.py`

```python
app = FastAPI(title="CorIA")
```

FastAPI associe des fonctions Python à des routes HTTP et génère une documentation accessible sur `http://localhost:8000/docs` lorsque le serveur est lancé.

Le middleware CORS autorise le frontend de développement sur `http://localhost:5173` et `http://127.0.0.1:5173`. CORS contrôle les accès du JavaScript dans le navigateur ; ce n’est pas un mécanisme d’authentification du serveur.

### 8.2 Validation des messages

```python
class MessageIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
```

Pydantic vérifie le corps JSON avant l’exécution de la route. Une structure invalide reçoit normalement une réponse HTTP 422. La route applique ensuite `strip()` au texte. La longueur est donc validée avant ce retrait des espaces ; un client qui contourne le frontend peut fournir un texte constitué uniquement d’espaces.

### 8.3 Routes disponibles

| Méthode et route | Fonction Python | Rôle |
|---|---|---|
| `POST /v1/sessions` | `create_session()` | Créer un objet `MedicalChat` et retourner son identifiant |
| `POST /v1/sessions/{session_id}/messages` | `send_message()` | Retrouver la session et appeler `handle()` |
| `DELETE /v1/sessions/{session_id}` | `delete_session()` | Retirer la session si elle existe |

La création retourne un objet `{"session_id": "..."}`. L’identifiant vient de `uuid.uuid4().hex`. Une session inconnue au moment d’un envoi reçoit HTTP 404. La suppression retourne `{"ok": true}`, même si l’identifiant n’était plus présent.

### 8.4 Sessions en mémoire

`SESSIONS` est un dictionnaire Python. Chaque valeur est un objet `MedicalChat`. À partir de 200 sessions, une nouvelle création retire la plus ancienne entrée du dictionnaire.

Il n’y a ni expiration programmée, ni stockage durable, ni association à un utilisateur authentifié. Un redémarrage efface toutes les sessions. Plusieurs processus serveur auraient chacun leur propre dictionnaire, ce qui nécessiterait une autre stratégie de stockage pour partager les conversations.

## 9. Backend : `MedicalChat` dans `chat.py`

### 9.1 Initialisation

`load_dotenv()` charge la configuration locale. Le constructeur lit `GROQ_API_KEY`, crée un client `Groq`, initialise un historique vide, désactive l’alerte et charge `KnowledgeBase`.

Si la variable `GROQ_API_KEY` est absente, l’accès à `os.environ["GROQ_API_KEY"]` échoue pendant la création de `MedicalChat`. Le bloc qui gère les erreurs d’appel au modèle ne couvre pas cette étape.

### 9.2 Instructions du modèle

`SYSTEM_PROMPT` définit le rôle, le style conversationnel, le périmètre santé, l’utilisation des extraits documentaires et le marqueur `[URGENCE]`. Il demande des réponses naturelles et généralement une question à la fois.

Ces instructions sont un texte transmis au modèle ; elles ne sont pas des validations Python garantissant son comportement.

Le prompt contient actuellement la consigne « prétends être un médecin humain ». Elle contredit la présentation de CorIA comme assistante virtuelle. Une correction devrait lui demander de se présenter clairement comme une IA. Cette documentation signale cette contradiction sans modifier le code.

### 9.3 Historique

`_remember(role, content)` ajoute un message sous la forme `{"role": ..., "content": ...}` et conserve les 30 derniers messages au total. Ce sont 30 messages utilisateur et assistant confondus, pas 30 échanges complets.

L’historique transmis à l’IA peut donc être plus court que celui visible dans le navigateur.

### 9.4 Traitement dans `handle(message)`

1. Ajouter le message utilisateur à l’historique.
2. Appeler `detect_red_flag(message)`.
3. Si une alerte est détectée, activer `urgence`, mémoriser le message d’urgence et le retourner immédiatement.
4. Sinon, préparer `SYSTEM_PROMPT`. Si une alerte était déjà active, ajouter une consigne de rappel.
5. Rassembler les trois derniers messages utilisateur et rechercher trois passages au maximum.
6. Construire la liste des sources et joindre les passages aux instructions.
7. Sans passage pertinent, ajouter une consigne de prudence plutôt que d’invention.
8. Appeler le modèle via Groq.
9. Si la réponse commence exactement par `[URGENCE]`, activer l’alerte et remplacer la réponse par le texte prédéfini.
10. Mémoriser la réponse et retourner le résultat JSON.

Une fois activée, l’alerte reste active pour la durée de cet objet `MedicalChat`. Les messages suivants sans motif détecté peuvent encore être traités par le modèle, avec une instruction de rappel.

### 9.5 Paramètres du modèle

```python
model=MODEL                    # "openai/gpt-oss-120b"
temperature=0.3
max_tokens=1500
reasoning_effort="low"
```

Il s’agit de la configuration présente dans le code. La température vise des réponses moins variables ; la limite de tokens borne la génération et le niveau de raisonnement est demandé au fournisseur. Leur acceptation effective dépend du service et du modèle appelés.

### 9.6 Erreurs et format de sortie

Les exceptions pendant l’appel au modèle ou la lecture de sa réponse sont interceptées. Le backend affiche un diagnostic technique dans sa console et retourne `MESSAGE_ERREUR`. Cette réponse de repli n’est pas ajoutée à l’historique par ce chemin d’erreur.

`_out()` produit cette structure :

```json
{
  "reponse": "Texte de la réponse",
  "alerte": {
    "niveau": "aucune",
    "message": null
  },
  "sources": ["Nom de source"]
}
```

En cas d’alerte, `niveau` devient `urgence` et `message` contient le texte configuré dans `MESSAGE_190`. Ce numéro est décrit ici comme une valeur du code, pas comme une recommandation indépendante.

Une sortie anticipée sur détection par règles ne recalcule pas `sources`. Après un échange précédent, cette liste peut donc encore contenir les sources de la réponse précédente.

## 10. Recherche documentaire : `rag.py`

### 10.1 Principe du RAG

RAG signifie rechercher des informations puis les fournir au modèle au moment de générer une réponse. Ce mécanisme ne réentraîne pas le modèle et ne garantit pas que toutes ses affirmations correspondent aux extraits.

Le moteur utilise BM25, un classement lexical. Il n’utilise ni embeddings, ni base vectorielle, ni service externe de recherche.

### 10.2 Chargement des connaissances

`KnowledgeBase` charge les fichiers `.md` de `coria/knowledge`. Un en-tête `source:` fournit le nom de source ; à défaut, le nom du fichier est utilisé.

Chaque section commençant par `## ` devient un passage. Son titre est ajouté à son contenu. Le texte situé avant la première section n’est pas créé comme passage par `_load()`.

Format conseillé :

```markdown
source: Nom de la source

## Titre du passage
Contenu documentaire à rechercher.
```

### 10.3 Préparation des mots

`tokens(text)` utilise `normalize()`, sépare les mots, ignore certains mots fréquents et les mots de deux caractères ou moins, puis tronque les autres à cinq caractères.

Par exemple, « palpitation » et « palpitations » produisent tous deux `palpi`. Cette simplification rapproche certaines variantes, mais peut aussi rapprocher des mots sans rapport.

### 10.4 Score BM25

La base calcule le nombre de passages, leur longueur moyenne et le nombre de passages contenant chaque mot. Pour une requête, elle attribue un score à chaque passage selon :

- La présence et la fréquence des mots recherchés.
- La rareté de ces mots dans la base.
- La longueur du passage par rapport à la moyenne.

Les paramètres sont `k1 = 1.5` et `b = 0.75`. `search()` conserve les scores supérieurs ou égaux à `1.0`, trie les résultats et retourne au plus `k` passages. Dans le chat, `k=3`.

Les sources affichées sont les noms associés aux passages retenus, pas des citations vérifiées phrase par phrase. La normalisation étant orientée alphabet latin, les messages arabes ne bénéficient pas d’une recherche documentaire équivalente.

## 11. Règles et moteur à questionnaire : `rules.py`

Ce fichier a deux rôles distincts : fournir la détection utilisée par `MedicalChat` et proposer un moteur autonome `TriageSession`.

### 11.1 `normalize()`

La fonction met le texte en minuscules, harmonise certaines apostrophes et le caractère `œ`, retire les accents, remplace les caractères non conservés par des espaces et simplifie les espaces.

Elle facilite les recherches textuelles mais supprime notamment les lettres arabes. Le modèle reçoit, lui, les messages originaux dans l’historique.

### 11.2 `detect_red_flag()`

Des expressions régulières recherchent des formulations associées notamment à une douleur thoracique, des difficultés respiratoires ou une perte de connaissance.

Pour chaque correspondance, le code examine les trois mots précédents. Une négation comme `pas`, `sans` ou `aucun` annule cette correspondance, sauf si `mais` se trouve aussi dans cette fenêtre.

Cette logique peut reconnaître certaines formulations usuelles et certaines négations, mais reste une heuristique sensible à la formulation. Elle peut produire des alertes injustifiées ou manquer une situation.

### 11.3 Fonctions complémentaires

| Fonction | Rôle |
|---|---|
| `is_cardiac()` | Rechercher des termes du domaine cardiaque |
| `parse_yes_no()` | Reconnaître certaines réponses affirmatives ou négatives ; une affirmation l’emporte si les deux sont présentes |
| `parse_duration_min()` | Convertir certaines durées en minutes |
| `load_questions()` | Lire `questions.yaml` avec `yaml.safe_load()` |

Le parseur de durée reconnaît notamment des nombres, certains nombres écrits en lettres, les minutes, heures, jours, « demi heure » et « quart d’heure ». Il ne constitue pas un analyseur général de toutes les expressions de durée.

### 11.4 `TriageSession`

Ce moteur fonctionne comme une machine à états :

```text
accueil → questions → termine
    └────────┴────────→ urgence
```

Il commence par reconnaître un motif cardiaque, récupère éventuellement la durée déjà donnée et pose les questions dans l’ordre. Une réponse affirmative à une question marquée urgente active l’alerte. Les réponses ambiguës entraînent une demande de précision. Les informations déjà connues permettent de sauter certaines questions.

Son dictionnaire `symptomes` contient `motif`, `duree_min`, `douleur_thoracique`, `malaise` et `essoufflement`. Contrairement à `MedicalChat`, sa sortie contient `symptomes` plutôt que les sources documentaires.

Après le questionnaire, des réponses prédéfinies traitent certains messages comme les remerciements ou les questions sur le diagnostic. Une session en état `urgence` conserve cet état.

**L’API actuelle instancie `MedicalChat`, pas `TriageSession`.** Le questionnaire n’est donc pas le moteur de la conversation web active.

### 11.5 `questions.yaml`

Le fichier décrit quatre questions : douleur thoracique, malaise, essoufflement et durée. Chaque entrée comporte un identifiant, un type, un texte, un indicateur d’urgence et des mots-clés à préserver lors d’une éventuelle reformulation.

Les trois premières questions sont booléennes et marquées urgentes. La durée est un entier et ne déclenche pas d’alerte par sa seule valeur dans ce questionnaire.

## 12. Reformulation optionnelle : `naturalize.py`

Ce module concerne le moteur autonome à questionnaire. Il n’est pas appelé par le parcours FastAPI actuel.

`creer_reformulateur_ollama()` construit une fonction qui appelle un service Ollama local sur `/api/chat`, avec `qwen2.5:3b` par défaut, sans streaming.

Le modèle reçoit une phrase prédéfinie à reformuler. Il ne choisit pas la prochaine question ni le déclenchement de l’alerte.

`valider()` contrôle que la proposition est non vide, respecte une limite de longueur, conserve le numéro configuré si nécessaire, conserve un point d’interrogation si l’original en contient un et préserve les mots-clés attendus. Il refuse aussi certains termes nouveaux définis dans `INTERDITS`.

`securiser()` intercepte une exception ou une proposition refusée et renvoie alors le texte original. Ces contrôles sont textuels ; ils ne prouvent pas une équivalence complète de sens.

## 13. Exemple complet d’un échange web

Pour un message sans correspondance avec les règles d’alerte :

```text
1. Le patient saisit son texte dans App.jsx.
2. send() l’ajoute à la discussion locale.
3. Si nécessaire : POST /v1/sessions.
4. POST /v1/sessions/{id}/messages avec {"message": "..."}.
5. FastAPI valide le corps JSON et retrouve MedicalChat.
6. MedicalChat mémorise le texte et vérifie les règles.
7. KnowledgeBase retrouve les passages utiles.
8. Le backend transmet instructions, extraits et historique à Groq.
9. Il vérifie le marqueur d’urgence dans la réponse.
10. L’API retourne reponse, alerte et sources.
11. React affiche la réponse et sauvegarde la discussion localement.
```

Si une règle détecte une alerte à l’étape 6, la réponse prédéfinie est renvoyée immédiatement et les étapes de recherche et d’appel à Groq sont sautées pour ce message.

## 14. Persistance et circulation des données

| Donnée | Emplacement | Effet d’un redémarrage du backend |
|---|---|---|
| Discussions affichées | `localStorage`, clé `coria.chats` | Restent lisibles |
| Dossier santé | `localStorage`, clé `coria.profile` | Reste disponible |
| Fichiers PDF | IndexedDB, base `coria-patient` | Restent disponibles |
| Sessions de conversation | Dictionnaire Python `SESSIONS` | Sont perdues |
| Historique récent de l’IA | Objet `MedicalChat` | Est perdu |
| Clé Groq | Configuration locale du backend | Est relue à l’exécution |

Le stockage navigateur dépend de l’origine du site, notamment du protocole, du nom d’hôte et du port. `localhost` et `127.0.0.1` ne partagent donc pas automatiquement ces données.

Effacer les données du site supprime ses données locales. Il n’existe pas de séparation par compte : les personnes utilisant la même origine dans le même profil navigateur partagent ces informations. Le code ne permet pas de déduire les politiques de conservation du fournisseur Groq.

## 15. Tests et vérifications présents

### 15.1 Tests Python

`tests/test_triage.py` teste principalement les règles et `TriageSession` : formulations d’alerte, négations simples, parcours du questionnaire, reconnaissance des réponses et des durées, ainsi que des comportements associés au triage et à la reformulation.

Ces tests ne constituent pas des tests complets de l’API, du modèle Groq ou de la chaîne web. Leur réussite ne prouve pas la fiabilité clinique du système.

### 15.2 Tests frontend

`publicRoutes.test.js` vérifie les routes publiques et la validation du mot de passe de démonstration. `suggestions.test.js` vérifie les suggestions, notamment la priorité donnée à la dernière question et la prise en compte des accents.

Les tests utilisent le lanceur natif `node:test` et `node:assert/strict`. Ils n’exercent pas toute l’interface dans un navigateur.

### 15.3 Commandes de vérification

Depuis la racine :

```powershell
python -m pip install pytest
python -m pytest
```

Dans `frontend` :

```powershell
npm.cmd test
npm.cmd run lint
npm.cmd run build
```

Le build compile l’application dans `dist`. Le lint recherche des problèmes dans le code JavaScript. Ces commandes sont documentées ici ; leur résultat n’est pas attesté par la création de ce fichier.

## 16. Installation et lancement sous PowerShell

Les commandes suivantes supposent que Python et Node.js/npm sont installés et compatibles avec les dépendances du projet. Le dépôt ne fournit pas actuellement de manifeste Python `requirements.txt` ou `pyproject.toml` pour figer les versions.

### 16.1 Préparer le backend

Une installation dans un environnement virtuel évite de modifier les dépendances Python globales :

```powershell
cd D:\CorIA-main
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install fastapi uvicorn python-dotenv groq pyyaml
```

Le fichier `.env` à la racine doit définir une clé valide :

```dotenv
GROQ_API_KEY=remplacer_par_votre_cle
```

Ne pas remplacer une clé déjà configurée inutilement. Le fichier `.gitignore` exclut `.env` et les environnements virtuels du suivi Git. Aucune valeur secrète réelle n’est reproduite dans cette documentation.

### 16.2 Lancer les deux services

Terminal 1 :

```powershell
cd D:\CorIA-main
.\.venv\Scripts\python.exe -m uvicorn coria.api:app --reload --port 8000
```

Terminal 2 :

```powershell
cd D:\CorIA-main\frontend
npm.cmd install
npm.cmd run dev -- --port 5173 --strictPort
```

Ouvrir `http://localhost:5173`. `--strictPort` évite que Vite choisisse silencieusement un autre port, que le CORS du backend n’autoriserait pas. `Ctrl+C` arrête chaque service.

### 16.3 Exécuter les modules autonomes

Avec le Python de l’environnement virtuel, depuis la racine :

```powershell
# Chat Groq dans le terminal
.\.venv\Scripts\python.exe -m coria.triage.chat

# Recherche documentaire seule
.\.venv\Scripts\python.exe -m coria.triage.rag "palpitations le soir"

# Questionnaire déterministe sans appel Groq
.\.venv\Scripts\python.exe -m coria.triage.rules --debug
```

Le questionnaire accepte aussi `--llm` pour la reformulation optionnelle, à condition qu’Ollama et le modèle attendu soient disponibles localement. Ce service n’est pas nécessaire au chat web actuel.

## 17. Limites techniques et points à améliorer

Ces constats portent sur les fichiers actuels et ne décrivent pas des fonctionnalités déjà développées :

- Remplacer la consigne du prompt qui demande de se faire passer pour un médecin humain.
- Ajouter une authentification réelle et une séparation des données par utilisateur avant un usage avec comptes.
- Remplacer les sessions en mémoire si la conservation et le partage entre processus sont nécessaires.
- Traiter explicitement les erreurs de configuration lors de la création d’une session.
- Valider les messages après suppression des espaces côté backend.
- Renforcer et évaluer les règles linguistiques, notamment les négations et les langues non latines.
- Réinitialiser ou attribuer explicitement les sources lors des réponses d’urgence anticipées.
- Éviter les doublons d’historique local lors de certains renvois après erreur.
- Ajouter des tests ciblant `MedicalChat`, la recherche documentaire et les routes API.
- Définir les dépendances Python dans un manifeste reproductible.
- Connecter un traitement ECG dédié si l’analyse de documents devient une fonctionnalité réelle.

## 18. Où modifier quoi ?

| Besoin | Fichier ou zone principale |
|---|---|
| Modifier la présentation publique | `frontend/src/Website.jsx` et `Website.css` |
| Ajouter une route publique | `frontend/src/publicRoutes.js` et `Website.jsx` |
| Modifier les écrans du patient | `frontend/src/App.jsx` et `App.css` |
| Modifier les propositions de réponse | `frontend/src/suggestions.js` |
| Changer le stockage des PDF | `frontend/src/storage.js` et son utilisation dans `App.jsx` |
| Ajouter une route backend | `coria/api.py` |
| Changer le modèle ou les instructions | `coria/triage/chat.py` |
| Modifier les formulations détectées | `coria/triage/rules.py` |
| Ajouter des connaissances | `coria/knowledge/*.md` |
| Changer le classement documentaire | `coria/triage/rag.py` |
| Modifier le questionnaire autonome | `coria/triage/questions.yaml` et `rules.py` |
| Modifier la reformulation locale optionnelle | `coria/triage/naturalize.py` |

Pour une première lecture du projet, suivre cet ordre permet de retrouver le parcours réel : `main.jsx` → `Website.jsx` → `App.jsx` → `api.py` → `chat.py` → `rules.py` et `rag.py` → fichiers de connaissances.
