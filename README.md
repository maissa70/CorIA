# CorIA : orientation cardiaque, analyse d'ECG expliquée et suivi

CorIA est une application web qui accompagne un patient de la première question jusqu'au suivi :

1. **Assistant d'orientation** : une cardiologue virtuelle (IA générative, Groq + RAG) mène une consultation. Des règles déterministes détectent les signes d'urgence **avant** l'IA et affichent le **190**.
2. **Analyse d'ECG 12 dérivations** (CSV, WFDB, NPY) par deux réseaux de neurones entraînés sur PTB-XL (ResNet1D et Transformer), avec contrôle qualité, mesures, carte d'explication et rapport en langage simple.
3. **Suivi** : demande d'ECG persistante, tableau de bord, chronologie, comparaison de deux ECG, journal de symptômes, fiches PDF.

> **CorIA est un projet étudiant. Ce n'est pas un dispositif médical et il ne pose aucun diagnostic.** En cas de douleur dans la poitrine, de malaise ou d'essoufflement : appelez le **190**.

## Équipe

- Maissa Guezzi
- Mariem Werghemmi
- Nour Amri
- Ikram Benali
- Mohamed Baazeoui
- Nour Harizi

## Démo vidéo

[![Démo vidéo de CorIA : cliquer pour la regarder](docs/captures/accueil.png)](docs/demo/CorIA-demo.mp4)

**[▶ Regarder la démo (6 min 52 s)](docs/demo/CorIA-demo.mp4)** : une patiente parcourt toutes les fonctionnalités dans la vraie application (assistante IA, alerte 190, import et analyse d'ECG, visualiseur, comparaison, suivi, paramètres, isolation entre patients), avec des sous-titres explicatifs.

## Sommaire

1. [Fonctionnalités](#1-fonctionnalités)
2. [Captures d'écran](#2-captures-décran) (et [démo vidéo](#démo-vidéo))
3. [Installation](#3-installation)
4. [Lancement](#4-lancement)
5. [Utilisation : parcours de démonstration](#5-utilisation--parcours-de-démonstration)
6. [Architecture du projet](#6-architecture-du-projet)
7. [Partie IA 1 : modèles d'analyse d'ECG](#7-partie-ia-1--modèles-danalyse-decg)
8. [Partie IA 2 : assistant d'orientation](#8-partie-ia-2--assistant-dorientation)
9. [Backend : base de données et API](#9-backend--base-de-données-et-api)
10. [Sécurité et données de santé](#10-sécurité-et-données-de-santé)
11. [Tests](#11-tests)
12. [Choix techniques](#12-choix-techniques)
13. [Limites connues](#13-limites-connues)
14. [Dépannage](#14-dépannage)
15. [Crédits et licences](#15-crédits-et-licences)

---

## 1. Fonctionnalités

| Domaine | Ce que fait CorIA |
|---|---|
| **Site public** | Accueil avec cœur 3D (Three.js), explication du fonctionnement, transparence sur l'IA, confidentialité, FAQ. Bandeau d'urgence 190 permanent. |
| **Compte patient** | Inscription avec consentements explicites (données de santé, IA externe), connexion sécurisée, profil, fiche d'urgence. |
| **Assistant** | Consultation guidée par une cardiologue virtuelle : questions progressives, barre d'avancement, synthèse, saisie et lecture vocales. Réponses en français, ou en arabe standard (fusha) si le patient écrit en arabe ou en dialecte tunisien. |
| **Urgence** | Détection des drapeaux rouges par règles (douleur thoracique intense, irradiation, malaise…) : écran plein d'urgence avec le 190, sans attendre l'IA. |
| **Demande d'ECG** | Quand l'assistant conseille un ECG, la demande est enregistrée et reste visible après reconnexion. Une fois l'ECG importé, l'assistant reprend la conversation. |
| **Import d'ECG** | Assistant en 3 étapes. Seuls les ECG numériques sont acceptés (CSV, WFDB `.hea` + `.dat`, NPY) ; images, PDF et fichiers renommés sont refusés. |
| **Résultat** | Contrôle qualité, probabilités des 5 classes, mesures (FC, PR, QRS, QT, QTc, axe), texte en langage simple au conditionnel, visualiseur ECG interactif (zoom, déplacement, clavier) avec carte d'attribution, vue 3D facultative, PDF. |
| **Suivi** | Tableau de bord, chronologie, comparaison de deux ECG, journal de symptômes, rapports PDF (résultat, consultation). |
| **Données** | Export complet (JSON et PDF), retrait des consentements, suppression réelle du compte. |
| **Accessibilité** | Mode « Lecture facile » (gros texte, phrases courtes, sans animation), taille du texte réglable, police Atkinson Hyperlegible, audit WCAG 2.2 AA (axe-core) sans violation grave. |
| **Mobile** | Interface responsive et **installable** sur téléphone (PWA : manifeste + service worker). |

---

## 2. Captures d'écran

Les captures sont produites automatiquement par les tests E2E (`npm.cmd run e2e`) dans `docs/captures/`.

| Accueil | Tableau de bord |
|---|---|
| ![Accueil](docs/captures/accueil.png) | ![Tableau de bord avec demande d'ECG en attente](docs/captures/tableau-de-bord.png) |
| **Assistant** | **Résultat d'un ECG** |
| ![Assistant](docs/captures/assistant.png) | ![Résultat ECG et visualiseur](docs/captures/resultat.png) |

---

## 3. Installation

Toutes les commandes sont pour **Windows / PowerShell**, lancées depuis la racine du projet.

### 3.1 Prérequis

| Outil | Version | Lien |
|---|---|---|
| Python | 3.10 ou plus (testé en 3.12) ; cocher « Add Python to PATH » | https://www.python.org/downloads/ |
| Node.js | 20 ou plus (version LTS, testé en 24) | https://nodejs.org/ |
| Clé Groq | gratuite, facultative (voir `CORIA_FAKE_LLM`) | https://console.groq.com/keys |

Le dossier `CorIA-prédiction/` doit contenir `artefacts/`, `code/`, `src/` et `data/norm_stats.json` : ce sont les modèles entraînés. Sans eux, l'analyse d'ECG ne fonctionne pas (ils sont fournis dans l'archive zip, pas sur GitHub, car trop lourds).

### 3.2 Configuration (une seule fois)

```powershell
copy .env.example .env
notepad .env
```

| Variable | Rôle |
|---|---|
| `GROQ_API_KEY` | Clé Groq, utilisée **uniquement côté serveur** (chat et rapport patient). |
| `GROQ_MODEL` | Modèle Groq (par défaut `openai/gpt-oss-120b`). |
| `CORIA_SECRET_KEY` | Secret de signature des sessions : une longue chaîne aléatoire. |
| `CORIA_FAKE_LLM` | `1` = réponses simulées, sans clé Groq (démo hors ligne, tests). Le reste de l'application fonctionne normalement. |
| `CORIA_COOKIE_SECURE` | `true` en production derrière HTTPS. |
| `CORIA_DATABASE_URL` | Facultatif. SQLite par défaut ; PostgreSQL en production. |

### 3.3 Dépendances (une seule fois, environ 10 minutes)

```powershell
# Backend (Python)
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# Frontend (Node)
cd ..\frontend
npm.cmd install
npx playwright install chromium   # seulement pour les tests E2E
cd ..
```

**Backend** (`backend/requirements.txt`) : FastAPI, Uvicorn, SQLAlchemy 2, Alembic, pydantic-settings, argon2-cffi, PyJWT, Groq, PyTorch (CPU), Captum, NeuroKit2, WFDB, NumPy, pandas, SciPy, Matplotlib, ReportLab, pytest.

**Frontend** (`frontend/package.json`) : React 19, React Router 7, Vite 8, three.js + @react-three/fiber + drei, polices Atkinson Hyperlegible, Inter et Manrope ; tests avec Vitest, Testing Library, Playwright et axe-core.

---

## 4. Lancement

### 4.1 En local (deux fenêtres PowerShell, à laisser ouvertes)

**Fenêtre 1, l'API** (http://localhost:8000, documentation interactive sur http://localhost:8000/docs) :

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

Attendre `Application startup complete` (environ 20 secondes, le temps de charger les modèles).

**Fenêtre 2, l'interface** :

```powershell
cd frontend
npm.cmd run dev
```

Ouvrir **http://localhost:5173**, créer un compte. `Ctrl + C` dans chaque fenêtre pour arrêter.

Le front appelle `/api`, que Vite relaie vers le port 8000 : front et API restent sur la même origine, ce qui permet des cookies de session `SameSite=Lax` sans CORS.

### 4.2 Démonstration publique en un clic

```powershell
.\lancer-demo.ps1
```

Le script construit le front, lance une API de démonstration (port 8010, base séparée), un serveur web (port 4173), puis ouvre un tunnel HTTPS Cloudflare (`cloudflared`) et affiche une adresse publique à partager, utilisable depuis un téléphone. L'adresse change à chaque lancement ; laisser la fenêtre ouverte pendant la démo.

### 4.3 Sur téléphone

Depuis l'adresse de démonstration, le navigateur propose « Ajouter à l'écran d'accueil » : CorIA s'installe comme une application (PWA).

### 4.4 Production

PostgreSQL (`CORIA_DATABASE_URL`), `alembic upgrade head`, `CORIA_COOKIE_SECURE=true`, front compilé (`npm.cmd run build`) servi avec l'API derrière le même domaine en HTTPS.

---

## 5. Utilisation : parcours de démonstration

Fichiers ECG d'exemple : `CorIA-prédiction/exemples_test/` (`NORM_1.csv`, `MI_1.csv`, `STTC_1.csv`, `CD_1.csv`, `HYP_1.csv`…, vrais ECG de PTB-XL non vus à l'entraînement) et `frontend/e2e/ecg_test_100hz.csv` (ECG simulé). Tous à 100 Hz.

1. **Accueil.** Sur ordinateur, le cœur 3D apparaît au premier mouvement de souris (sur mobile, une image fixe). Le bandeau 190 est visible en haut.
2. **Lecture facile.** Activer « Lecture facile » : gros texte, phrases courtes, aucune animation. Le réglage est conservé ; essayer aussi A- / A / A+.
3. **Inscription.** Créer un compte ; le consentement « données de santé » est obligatoire, cocher aussi « IA externe ».
4. **Honnêteté de l'IA.** Dans l'Assistant, écrire « Est-ce que je parle à un humain ? » : la réponse dit que c'est une IA médicale, puis la consultation continue.
5. **Arabe.** Écrire « عندي وجيعة في صدري » (dialecte tunisien) : réponse en arabe standard.
6. **Urgence.** Écrire « douleur thoracique intense qui irradie dans le bras gauche depuis 20 minutes » : écran d'urgence plein écran avec le **190**, sans appel à l'IA.
7. **Demande d'ECG.** Nouvelle conversation : décrire des palpitations (début, durée, circonstances). Après quelques échanges, l'assistante demande un ECG et une carte « ECG demandé » apparaît.
8. **Persistance.** Se déconnecter puis se reconnecter : la demande est toujours sur le tableau de bord et un rappel s'affiche une fois.
9. **Refus de fichier.** Dans « Importer un ECG », déposer une image `.png`, puis un `.pdf` renommé en `.csv` : message « Ce fichier n'est pas un ECG numérique. Formats acceptés : CSV, WFDB (.hea + .dat) ou NPY… ». Le front bloque le premier, l'API le second (code 415).
10. **Import valide.** Importer `MI_1.csv` à 100 Hz : résultat en langage simple au conditionnel, avec niveau de qualité (si NORM : « ne permet pas d'exclure »). La demande passe à « reçue » et l'assistante reprend la conversation.
11. **Visualiseur.** Zoom à la molette ou avec + / -, déplacement avec les flèches, info-bulle sur un segment ; une fois l'explication calculée, activer la carte d'attribution.
12. **Suivi.** Importer un second ECG puis « Comparer » ; ajouter une entrée au journal ; vérifier la chronologie ; télécharger le PDF du résultat et la fiche de consultation ; ouvrir la fiche d'urgence.
13. **Isolation.** Créer un second compte dans une fenêtre privée et ouvrir l'URL d'un résultat du premier compte : « introuvable » (404).
14. **Données.** Dans le profil : exporter en JSON et en PDF ; retirer le consentement « IA externe » (le chat l'explique, le 190 fonctionne toujours) ; supprimer le compte en retapant l'e-mail (la reconnexion échoue ensuite).

---

## 6. Architecture du projet

```
CorIA/
├── backend/                 API FastAPI unique
│   ├── app/
│   │   ├── main.py          application, routeurs, en-têtes de sécurité, chargement des modèles au démarrage
│   │   ├── core/            configuration (.env), sécurité (Argon2, JWT, CSRF), limitation de débit, journaux
│   │   ├── db/              modèles SQLAlchemy 2, session
│   │   ├── routers/         auth, patients, chat, ecg, history, reports
│   │   ├── schemas/         schémas Pydantic
│   │   └── services/
│   │       ├── triage/      règles de drapeaux rouges, RAG, questions (questions.yaml)
│   │       ├── chat.py      conversation persistée, détection de l'issue d'orientation
│   │       ├── ecg_requests.py, files.py, inference.py, rapport.py, pdf.py, timeline.py
│   ├── ml/wrapper.py        passerelle vers le code ML de CorIA-prédiction (sans le modifier)
│   ├── knowledge/           base de connaissances du RAG (lue par l'assistant à l'exécution)
│   ├── alembic/             migrations de la base
│   └── tests/               tests pytest
├── frontend/                React 19 + Vite
│   ├── src/pages/           Landing, Auth, Dashboard, Assistant, EcgImport, EcgResult, Compare, Suivi, Rapports, Journal, Profile, Emergency
│   ├── src/components/      cœur 3D, visualiseur ECG, barre latérale…
│   ├── src/styles/          design system en CSS natif (variables)
│   ├── public/              images, icônes, manifeste PWA, service worker
│   └── e2e/                 tests Playwright
├── CorIA-prédiction/        pipeline ML : entraînement, modèles, prétraitement, explications
│   ├── code/                architectures (coria_models.py), entraînement (coria_utils.py), inférence (predictor.py)
│   ├── src/                 prétraitement et QC (ecg_preproc.py), mesures (mesures.py), explications (explain.py), rapport LLM
│   ├── artefacts/           poids, configurations, calibrations, résultats d'expériences
│   ├── data/                jeu de données PTB-XL préparé et statistiques de normalisation
│   ├── exemples_test/       ECG d'exemple pour la démo
│   └── app.py               première interface Streamlit (remplacée par l'application web)
├── docs/captures/           captures d'écran générées par les tests E2E
├── docs/demo/               vidéo de démonstration
├── lancer-demo.ps1          démonstration publique en un clic
└── .env.example             modèle de configuration
```

**Flux principal.** Le patient discute avec l'assistant → les règles vérifient l'urgence → sinon le LLM répond, enrichi par le RAG → si un ECG est conseillé, une demande est enregistrée → le patient importe son fichier → l'API le valide, le prétraite, contrôle sa qualité, le passe dans le modèle, calcule les mesures → le résultat s'affiche en langage simple, l'explication est calculée en tâche de fond → l'assistant reprend la conversation.

---

## 7. Partie IA 1 : modèles d'analyse d'ECG

### 7.1 Tâche et données

Classification **multilabel** d'un ECG 12 dérivations en cinq super-classes :

| Code | Signification |
|---|---|
| `NORM` | ECG normal |
| `MI` | Infarctus du myocarde |
| `STTC` | Anomalies ST/T |
| `CD` | Troubles de conduction |
| `HYP` | Hypertrophie |

Jeu de données : **PTB-XL** (PhysioNet), 21 799 ECG de 10 s à 100 Hz, tableau `(21799, 12, 1000)`. Ordre des dérivations : `I, II, III, AVR, AVL, AVF, V1…V6`.

| Fichier (`CorIA-prédiction/data/`) | Contenu |
|---|---|
| `X_100hz.npy` | signaux (float32) |
| `y_super.npy`, `y_rythme.npy` | étiquettes des 5 super-classes, étiquettes rythmiques |
| `meta.parquet` | identifiants, âge, sexe, folds, codes SCP, qualité |
| `norm_stats.json` | statistiques de normalisation calculées sur les folds d'entraînement |

Découpage : folds 1 à 8 pour l'entraînement (17 084 ECG), fold 9 pour la validation, la calibration et les seuils (2 146 ECG), fold 10 pour le test (2 158 ECG).

### 7.2 Modèles et entraînement

- **ResNet1D** (CNN, 3,3 M paramètres) et **Transformer** (0,8 M paramètres), définis dans `code/coria_models.py`.
- Entraînement, augmentations, choix du checkpoint, métriques et calibration dans `code/coria_utils.py`, sur GPU (Google Colab).
- Chaque modèle livré est un **ensemble de 3 initialisations** (seeds). L'inférence découpe l'ECG en fenêtres de 250 points (pas de 125) et moyenne les logits.
- **Calibration vectorielle** des logits et **seuil par classe**, fixés sur le fold 9 (`calibration.json` dans chaque artefact).

Pipeline d'inférence : lecture du fichier → 12 dérivations, 100 Hz, 10 s → filtre 0,5–40 Hz → normalisation → contrôle qualité → ensemble de modèles → calibration → comparaison au seuil de chaque classe. Si le contrôle qualité est « inexploitable », aucune prédiction n'est affichée : seules les consignes pour refaire l'examen le sont.

### 7.3 Résultats sur le test (fold 10)

| Métrique (ensembles) | ResNet1D | Transformer |
|---|---:|---:|
| macro-AUC | **0,9296** | 0,9248 |
| macro-F1 | **0,7437** | 0,7359 |
| micro-F1 | 0,7706 | 0,7679 |
| F1 par échantillon | 0,7724 | 0,7761 |
| Hamming loss | 0,1268 | 0,1305 |
| Exact match | 0,5723 | 0,5621 |
| Temps d'inférence CPU (médiane, 1 ECG) | 75 ms | 39 ms |

Par classe (moyenne sur 3 seeds) :

| Classe | AUC CNN | AUC Transf. | F1 CNN | F1 Transf. | Sensibilité CNN | Sensibilité Transf. |
|---|---:|---:|---:|---:|---:|---:|
| NORM | 0,945 | 0,944 | 0,857 | 0,860 | 0,888 | 0,928 |
| MI | 0,918 | 0,920 | 0,726 | 0,737 | 0,784 | 0,792 |
| STTC | 0,934 | 0,938 | 0,752 | 0,770 | 0,822 | 0,793 |
| CD | 0,920 | 0,902 | 0,754 | 0,726 | 0,782 | 0,768 |
| HYP | 0,900 | 0,900 | 0,537 | 0,561 | 0,782 | 0,784 |

Erreur de calibration (ECE) entre 0,012 et 0,023 pour toutes les classes.

**Lecture.** Le CNN a un avantage de macro-AUC significatif (+0,0048, IC 95 % apparié par bootstrap [0,002 ; 0,008]) ; pour le macro-F1, l'intervalle inclut zéro. Le Transformer est meilleur en F1 pour NORM et STTC, et deux fois plus rapide. Les deux modèles ont une faible précision pour HYP. Référence : Strodthoff et al. (2020) rapportent 0,930 de macro-AUC pour `resnet1d_wang` sur la même tâche ; notre CNN atteint 0,9296.

### 7.4 Mesures et explications

- **Mesures** (`src/mesures.py`, NeuroKit2) : FC, intervalles RR, PR, QRS, QT, QTc et axe du QRS. À 100 Hz, un échantillon représente 10 ms.
- **Explications** (`src/explain.py`, Captum) : Integrated Gradients (méthode par défaut, commune aux deux modèles), Grad-CAM pour le CNN, attention rollout pour le Transformer, occlusion. L'application les affiche comme carte de chaleur sur le tracé.
- **Évaluation des explications** : masquer les zones jugées importantes fait baisser la probabilité MI nettement plus qu'un masquage aléatoire pour le CNN (IG : −0,023 contre +0,003), mais pas pour le Transformer. Sur le fold 10, la part d'attribution sur les dérivations du territoire de l'infarctus ou sur les segments ST/T n'est que légèrement au-dessus du hasard (0,35 contre 0,34 pour MI avec le CNN). Les cartes restent partiellement corrélées après randomisation des poids.

Ces cartes montrent une **influence numérique** du signal sur le modèle, pas une localisation diagnostique validée ; l'interface le dit au patient.

---

## 8. Partie IA 2 : assistant d'orientation

L'assistant fonctionne en trois couches :

1. **Règles déterministes (avant tout LLM)** : `services/triage/rules.py` détecte les drapeaux rouges et renvoie directement le message d'urgence 190. Cette couche ne dépend ni de Groq ni d'un consentement.
2. **RAG** : `services/triage/rag.py` sélectionne les passages pertinents de `backend/knowledge/` (douleur thoracique, palpitations, ECG ; sources citées en tête de chaque fichier) et les ajoute au contexte.
3. **LLM (Groq)** : rôle de « médecin cardiologue virtuelle », qui reconnaît honnêtement être une IA si on le lui demande. Il signale son orientation par une balise en fin de réponse (`[ORIENTATION:ECG]`, `[ORIENTATION:BENIN]`, `[URGENCE]`), retirée avant affichage ; une détection par expressions régulières (« faire un ECG ») sert de double sécurité.

Autres points :

- **Arabe** : si le dernier message est en arabe (ou en dialecte tunisien en lettres latines), le serveur impose une réponse en arabe standard ; si la réponse n'est pas majoritairement en arabe, le LLM est relancé une fois.
- **« Explique-moi mon résultat »** : seul un résumé anonyme du résultat est transmis au LLM, et seulement avec le consentement correspondant.
- **Rapport patient** : le LLM rédige un résumé du résultat ; les nombres qu'il cite sont vérifiés contre les vraies mesures.
- **Avancement** : calculé par heuristique selon les thèmes déjà abordés (motif, début, circonstances, intensité, symptômes associés, antécédents, traitements).

---

## 9. Backend : base de données et API

### 9.1 Schéma

```
users(id, email UNIQUE, password_hash, role[patient|medecin], display_name, created_at, deleted_at)
patient_profiles(user_id, age, sexe, antecedents, traitements, allergies, contact_urgence_nom, contact_urgence_tel, updated_at)
consents(id, user_id, kind[donnees_sante|llm_externe|chat_contexte_ecg], granted, created_at)
chat_sessions(id, user_id, title, created_at, updated_at, urgence)
chat_messages(id, session_id, role[user|assistant|system_event], content, sources, created_at)
triage_outcomes(id, user_id, session_id, issue[benin|ecg_conseille|urgence], resume, created_at)
ecg_requests(id, user_id, session_id, outcome_id, motif, statut[en_attente|recu|annule], ecg_record_id, created_at, updated_at)
ecg_records(id, user_id, stored_name, original_ext, sha256, fs, unite, n_points, qc, qc_statut, request_id, created_at)
predictions(id, user_id, ecg_record_id, modele, modele_version, probabilites, seuils, positifs, mesures,
            resume, explication, explication_statut[pending|done|error], rapport_llm, created_at)
symptom_entries(id, user_id, type, intensite 1-10, contexte, note, created_at)
audit_log(id, user_id, action, target, created_at, ip_hash)
```

Chaque table patient porte `user_id` et toutes les requêtes filtrent sur l'utilisateur connecté.

### 9.2 Routes (préfixe `/api`, documentées sur `/docs`)

| Domaine | Routes |
|---|---|
| auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/csrf` |
| patients | `GET/PUT /patients/me/profile`, `GET/POST /patients/me/consents`, `GET /patients/me/export`, `DELETE /patients/me` |
| chat | `GET/POST /chat/sessions`, `GET/DELETE /chat/sessions/{id}`, `POST /chat/sessions/{id}/messages`, `POST /chat/sessions/{id}/explain-result` |
| ecg | `GET /ecg/requests/active`, `POST /ecg/requests/{id}/cancel`, `POST /ecg/upload`, `GET /ecg/records`, `GET /ecg/records/{id}`, `GET /ecg/records/{id}/signal`, `GET /ecg/predictions/{id}`, `GET /ecg/predictions/{id}/explanation`, `POST /ecg/predictions/{id}/rapport`, `GET /ecg/template.csv`, `GET /ecg/models` |
| history | `GET /history/timeline`, `GET /history/dashboard`, `GET/POST /history/symptoms`, `DELETE /history/symptoms/{id}` |
| reports | `GET /reports/predictions/{id}.pdf`, `GET /reports/consultation.pdf`, `GET /reports/emergency` |

---

## 10. Sécurité et données de santé

- **Secrets** : la clé Groq reste dans `.env`, côté serveur, jamais dans le navigateur.
- **Authentification** : mots de passe Argon2id ; session JWT dans un cookie `httpOnly`, `SameSite=Lax` (`Secure` en production) ; protection CSRF par *double submit* (en-tête `X-CSRF-Token`) ; limitation de débit sur la connexion, le chat et l'import.
- **Isolation** : chaque route vérifie que la ressource appartient au patient connecté ; sinon **404** (et non 403, pour ne pas révéler son existence). Testé.
- **Fichiers** : liste blanche CSV / WFDB / NPY, vérification du contenu réel, refus des signatures binaires (PDF, images, vidéo, zip, docx), taille maximale, nom aléatoire, stockage hors du dossier web.
- **Consentements** explicites : données de santé, IA externe, partage du résultat avec l'assistant. Sans consentement « IA externe », Groq n'est jamais appelé, mais le 190 fonctionne toujours.
- **Droits du patient** (loi tunisienne n° 2004-63, principes du RGPD) : export JSON / PDF, suppression **réelle** du compte (base et fichiers ; seule une ligne d'audit anonymisée est conservée).
- **Journaux** sans donnée de santé en clair.

---

## 11. Tests

```powershell
cd backend;  .\.venv\Scripts\python.exe -m pytest -q   # tests backend
cd frontend; npm.cmd test                              # tests unitaires du front (Vitest)
cd frontend; npm.cmd run build                         # compilation de production
cd frontend; npm.cmd run e2e                           # E2E : lance lui-même l'API (port 8001, LLM simulé) et le front (port 4174)
```

| Suite | Résultat |
|---|---|
| Backend `pytest` | **127 réussis**, 0 échec : triage (drapeaux rouges), fichiers et prédiction de bout en bout, authentification et isolation entre patients, prompt du chat, demande d'ECG, historique, wrapper ML, absence de donnée de santé dans les journaux. |
| Front `vitest` | **27 réussis**, 0 échec. |
| E2E Playwright (Chromium) | 3 parcours : inscription → chat → demande d'ECG → reconnexion → import → résultat ; refus d'une image ; Lecture facile. Audit axe-core WCAG 2.2 AA sur les pages visitées. |

Les avertissements de pytest viennent de pandas, dans le code de `CorIA-prédiction`.

---

## 12. Choix techniques

| Choix | Pourquoi |
|---|---|
| Le backend lit le code ML **sur place** dans `CorIA-prédiction/` (`backend/ml/wrapper.py`), sans le copier ni le modifier. | Une seule source de vérité pour le pipeline ML. Chaque modèle est chargé avec **son** `coria_models.py`, une seule fois au démarrage. |
| FastAPI + SQLAlchemy 2 + Alembic ; SQLite en développement, PostgreSQL en production. | Démarrage en une commande sous Windows, même code en production. |
| Explications en tâche de fond (pool de threads, statut `pending` / `done` / `error` en base). | La prédiction prend moins d'une seconde, l'explication plusieurs : le patient voit son résultat tout de suite. Aucun broker (Celery, Redis) à installer. |
| Aucune prédiction stockée ni renvoyée si le QC est « inexploitable ». | Un résultat sur un mauvais tracé ne doit jamais pouvoir s'afficher, même par erreur. |
| Orientation du chat par balises + expressions régulières. | Une seule requête au LLM, réponse naturelle préservée, double sécurité. |
| CSS natif avec variables (pas de Tailwind), animations en CSS. | Bundle léger ; thèmes, Lecture facile et taille du texte pilotés par des variables sur `<html>`. |
| Cœur 3D en Three.js, chargé seulement sur ordinateur et après le premier geste ; image fixe sinon. | Performance sur mobile (avec la 3D chargée d'emblée, le score Lighthouse mobile tombait à 72). |
| Visualiseur ECG en SVG fait maison. | Zoom, déplacement, clavier et carte d'attribution sans bibliothèque lourde. |
| Seuil QTc adapté au sexe du profil (450 ms homme, 460 ms femme), pour l'affichage. | Interprétation plus juste sans modifier le pipeline ML. |
| Tests E2E avec LLM simulé (`CORIA_FAKE_LLM=1`). | Tests reproductibles, sans clé ni coût. |
| Images converties en WebP (~25 Ko au lieu de 1,6 Mo). | Temps de chargement. |

---

## 13. Limites connues

- **Aucune validation clinique.** Modèles évalués uniquement sur PTB-XL ; aucun export réel d'un appareil tunisien n'a été essayé.
- **Groq réel non testé automatiquement** : les tests utilisent un faux client ; le respect du rôle, de l'arabe et des balises a été vérifié à la main.
- **Interface en français seulement** (le chat répond en arabe, mais les menus ne sont pas traduits ; le système i18n est prêt).
- **Espace médecin absent** : prévu dans le modèle de données (rôle `medecin`), sans écran.
- **Limitation de débit en mémoire** : à remplacer par Redis en production multi-processus.
- **SQLite en développement** ; la migration Alembic n'a pas été essayée sur PostgreSQL.
- **PDF sans figure d'explication** (seulement les dérivations influentes).
- **Pas de déploiement HTTPS permanent** (seulement la démo par tunnel).

---

## 14. Dépannage

| Symptôme | Solution |
|---|---|
| `py` n'est pas reconnu | Réinstaller Python en cochant « Add Python to PATH ». |
| « l'exécution de scripts est désactivée » | Taper d'abord `Set-ExecutionPolicy -Scope Process Bypass`. |
| Le port 8000 ou 5173 est déjà utilisé | Fermer l'autre programme, ou redémarrer l'ordinateur. |
| L'assistante ne répond pas | Vérifier `GROQ_API_KEY` dans `.env`, ou mettre `CORIA_FAKE_LLM=1`. |
| L'analyse d'ECG échoue | Vérifier que `CorIA-prédiction/artefacts` est présent. |
| Installation de PyTorch impossible | Installer d'abord la version CPU recommandée sur pytorch.org, puis relancer `pip install -r requirements.txt`. |

---

## 15. Crédits et licences

- **Données d'entraînement** : PTB-XL (PhysioNet), licence CC BY 4.0. Référence de comparaison : Strodthoff et al., *Deep Learning for ECG Analysis: Benchmarks and Insights from PTB-XL*, IEEE JBHI 2020, DOI 10.1109/JBHI.2020.3022989.
- **Base de connaissances du RAG** : sources citées en tête de chaque fichier de `backend/knowledge/`.
- **Polices** : Atkinson Hyperlegible (Braille Institute of America), Inter, Manrope, toutes sous licence SIL Open Font License 1.1, auto-hébergées via `@fontsource`.
- **Bibliothèques** : React, React Router, three.js, @react-three/fiber et drei, FastAPI, SQLAlchemy, NeuroKit2, WFDB (MIT) ; PyTorch, Captum, ReportLab (BSD).
- **Illustrations** : images du projet CorIA (`frontend/public/images/`), converties en WebP.
