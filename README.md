# CorIA : orientation cardiaque, analyse d'ECG expliquée et suivi

CorIA réunit en une seule application web :

- un **assistant d'orientation** : une cardiologue virtuelle (IA, Groq + RAG) mène la consultation, avec des règles déterministes de drapeaux rouges qui passent avant le LLM (message 190) ;
- l'**analyse d'ECG 12 dérivations** (CSV, WFDB, NPY) par les modèles ResNet1D et Transformer du projet `CorIA-prédiction`, avec contrôle qualité, mesures, carte d'attribution et rapport patient ;
- le **suivi** : demande d'ECG persistante, tableau de bord, chronologie, comparaison d'ECG, journal de symptômes, fiches PDF.

> **CorIA n'est pas un dispositif médical et ne pose aucun diagnostic.** En cas de douleur dans la poitrine, de malaise ou d'essoufflement : appelez le **190**.

## Architecture

```
CorIA/
├── backend/           API FastAPI unique (SQLAlchemy 2, Alembic, Argon2, JWT en cookie httpOnly, CSRF)
│   ├── app/           main.py, core/, db/, routers/, services/
│   ├── ml/            wrapper du pipeline de CorIA-prédiction (aucune modification du code ML)
│   ├── knowledge/     base RAG
│   ├── alembic/       migrations
│   └── tests/         pytest
├── frontend/          React 19 + Vite (design system CSS, three.js en différé), Vitest, Playwright
├── CorIA-assistant/   ancien assistant (conservé jusqu'à validation)
├── CorIA-prédiction/  pipeline ML, artefacts et données (lus par le backend, jamais modifiés)
└── docs/              ARCHITECTURE, DECISIONS, PROGRESSION, RAPPORT_FINAL
```

Détails : [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (schéma de la base, routes, choix techniques, écrans) et [docs/DECISIONS.md](docs/DECISIONS.md).

## Installation sous Windows

Prérequis : Python 3.10 ou plus récent (testé en 3.12), Node.js 20 ou plus récent (testé en 24), Git. Les dossiers `CorIA-prédiction/artefacts`, `code` et `data/norm_stats.json` doivent être présents.

```powershell
# 1. Secrets : une seule clé, côté serveur
copy .env.example .env
notepad .env          # renseigner GROQ_API_KEY et CORIA_SECRET_KEY

# 2. Backend
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt

# 3. Frontend
cd ..\frontend
npm.cmd install
```

## Lancement en local

Deux terminaux PowerShell :

```powershell
# Terminal 1 : API (http://localhost:8000/docs)
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

```powershell
# Terminal 2 : interface (http://localhost:5173)
cd frontend
npm.cmd run dev
```

Le front appelle `/api`, que Vite relaie vers le port 8000 : les cookies de session restent sur la même origine. Pour une démonstration sans clé Groq, ajoutez `CORIA_FAKE_LLM=1` dans `.env` (réponses simulées).

Production : PostgreSQL (`CORIA_DATABASE_URL`), `alembic upgrade head`, `CORIA_COOKIE_SECURE=true`, front compilé (`npm.cmd run build`) servi avec l'API derrière le même domaine en HTTPS.

## Tests

```powershell
cd backend;  .\.venv\Scripts\python.exe -m pytest -q        # backend (triage, auth, isolation, fichiers, demande d'ECG, prédiction de bout en bout)
cd frontend; npm.cmd test                                   # Vitest
cd frontend; npx playwright install chromium; npm.cmd run e2e   # 3 parcours E2E + audit axe-core
```

## Captures d'écran

Les captures sont générées par les tests E2E dans `docs/captures/` (accueil, tableau de bord, assistant, résultat ECG, Lecture facile).

![Accueil](docs/captures/accueil.png)
![Tableau de bord avec demande d'ECG en attente](docs/captures/tableau-de-bord.png)
![Assistant](docs/captures/assistant.png)
![Résultat ECG et visualiseur](docs/captures/resultat.png)

## Sécurité et données de santé

- Clé Groq uniquement dans `.env`, côté serveur.
- Mots de passe Argon2id, session JWT en cookie `httpOnly` `SameSite=Lax` (`Secure` en production), jeton CSRF, limitation de débit (connexion, chat, import).
- Chaque route vérifie que la ressource appartient au patient connecté (sinon 404) ; testé.
- Consentements explicites (données de santé, IA externe, partage du résultat avec l'assistant), export JSON/PDF, suppression réelle du compte (loi n° 2004-63, principes du RGPD).
- Seuls les ECG numériques CSV / WFDB / NPY sont acceptés : liste blanche, vérification du contenu réel, signatures binaires refusées, taille maximale, nom aléatoire, stockage hors du dossier web.
- Journaux sans données de santé en clair.
