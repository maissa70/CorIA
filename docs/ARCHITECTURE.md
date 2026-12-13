# CorIA : architecture de l'application fusionnée

Ce document est issu de la phase 0 (audit et plan). Il sert de référence pour les phases 1 à 9.

## 1. Audit : incohérences relevées dans l'existant

| # | Où | Constat | Traitement prévu |
|---|----|---------|------------------|
| 1 | `CorIA-assistant/coria/triage/chat.py` | Ligne `-prétends être un médecin humain` : ambiguë, contraire à l'honnêteté envers le patient. | Remplacée par la consigne « médecin cardiologue virtuelle, IA honnête si on lui demande » (règle 3). Test dédié. |
| 2 | `chat.py` | Répond « dans la langue » de l'utilisateur, donc potentiellement en dialecte tunisien. | Toujours en arabe standard moderne (fusha) si la personne écrit en arabe ou en dialecte. |
| 3 | `chat.py` / `rapport_llm.py` | Modèle Groq codé en dur dans `chat.py`, variable `GROQ_MODEL` dans `rapport_llm.py`. Deux `.env` séparés. | Une seule config (`GROQ_API_KEY`, `GROQ_MODEL`) dans `.env` à la racine du backend, lue par pydantic-settings. |
| 4 | `coria/api.py` | Sessions de chat en mémoire, perdues au redémarrage ; la plus ancienne est évincée au-delà de 200. | Messages persistés en base ; `MedicalChat` reconstruit depuis l'historique. |
| 5 | Front (`Website.jsx`, FAQ) | Annonce un dépôt d'ECG PDF et « analyse IA à venir », alors que le pipeline ne lit que CSV / WFDB / NPY. | Bibliothèque PDF et IndexedDB supprimées ; seuls les ECG numériques sont acceptés et annoncés. |
| 6 | `rules.py` (`_HORS_SCRIPT`) | Mentionne « WFDB ou CSV » mais pas NPY. | Message aligné sur les trois formats. |
| 7 | Front | Connexion / inscription factices ; données dans `localStorage`, partagées entre utilisateurs d'un même navigateur. | Authentification réelle côté serveur, données en base, isolation par patient sur chaque route. |
| 8 | `app.py` Streamlit | L'onglet « Prédiction (détails) » affiche les probabilités même si le QC est « inexploitable ». | L'API ne renvoie aucune prédiction quand le QC est inexploitable ; elle explique comment refaire l'examen. |
| 9 | `app.py` `charger_predictor` | `sys.modules.pop("coria_models")` puis insertion du dossier dans `sys.path` *seulement s'il n'y est pas* : en rechargeant un modèle déjà chargé, Python peut importer le `coria_models.py` de l'autre modèle. | Le wrapper `ml/` remet explicitement le dossier d'artefacts en tête de `sys.path` avant chaque chargement, et charge les modèles une seule fois au démarrage. |
| 10 | `ecg_preproc.py` | `norm_stats.json` cherché à côté du module (absent) ; il faut passer `data/norm_stats.json`. | Le wrapper charge toujours `data/norm_stats.json` (chemin configurable). |
| 11 | `CorIA-prédiction/.venv` | Python 3.9, alors que `reportlab` exige 3.10+ (le PDF plante). | Nouvel environnement `backend/.venv` en Python 3.12. |
| 12 | `rapport_llm.py` | Plage QTc « sexe non communiqué ». | Inchangé dans le pipeline. L'interface affiche le seuil adapté au sexe du profil, s'il est renseigné. |
| 13 | `chat.py` | `print(f"[DEBUG] … {e}")` : un message d'exception peut contenir du contenu de la requête. | Logs structurés sans contenu de santé (type d'erreur seulement). |
| 14 | `rules.py` `TriageSession` | Machine à états testée mais non branchée sur l'API (seuls `detect_red_flag` et `MESSAGE_190` sont utilisés). | Conservée et testée telle quelle ; `detect_red_flag` reste la couche 1 avant le LLM. |
| 15 | Assistant ↔ ECG | Aucun lien entre l'orientation « faire un ECG » et l'analyse de l'ECG. | Demande d'ECG persistante (`ecg_requests`) et reprise de la conversation après import. |

## 2. Arborescence

```
CorIA/
├── backend/
│   ├── app/
│   │   ├── main.py              # app FastAPI, routers, CORS, en-têtes de sécurité, lifespan (chargement des modèles)
│   │   ├── core/                # config.py (pydantic-settings), security.py (Argon2, JWT, CSRF), ratelimit.py, logs.py
│   │   ├── db/                  # base.py, session.py, models.py (SQLAlchemy 2)
│   │   ├── routers/             # auth, patients, chat, ecg, history, reports
│   │   ├── services/
│   │   │   ├── triage/          # rules.py, rag.py, naturalize.py, questions.yaml (repris de l'assistant)
│   │   │   ├── chat.py          # MedicalChat persisté + détection de l'issue d'orientation
│   │   │   ├── ecg_requests.py  # cycle de vie de la demande d'ECG
│   │   │   ├── files.py         # validation stricte des fichiers ECG
│   │   │   ├── inference.py     # prédiction, mesures, explications asynchrones
│   │   │   ├── rapport.py       # résumé patient + rapport LLM (rapport_llm.py)
│   │   │   ├── pdf.py           # PDF du résultat (_generer_pdf déplacé) et fiche consultation
│   │   │   └── timeline.py      # chronologie unique
│   │   └── schemas/             # Pydantic
│   ├── ml/                      # wrapper autour de CorIA-prédiction/src, code/ et artefacts/
│   ├── knowledge/               # base RAG (copiée de l'assistant)
│   ├── alembic/                 # migrations
│   ├── tests/
│   └── requirements.txt
├── frontend/                    # React 19 + Vite, une seule application
├── docs/                        # ARCHITECTURE, DECISIONS, PROGRESSION, RAPPORT_FINAL
├── .env.example
└── README.md
```

`CorIA-prédiction/` reste en place, sans modification (l'ancien `CorIA-assistant/`, entièrement repris dans `backend/`, a été retiré une fois la fusion validée). Le backend lit le code ML **directement** dans `CorIA-prédiction/` (`src/`, `code/`, `artefacts/`, `data/norm_stats.json`), avec des chemins configurables (`CORIA_ML_ROOT`).

## 3. Schéma de la base

```
users(id, email UNIQUE, password_hash, role[patient|medecin], display_name, created_at, deleted_at)
patient_profiles(user_id PK/FK, age, sexe[F|M|autre|NULL], antecedents, traitements, allergies,
                 contact_urgence_nom, contact_urgence_tel, updated_at)
consents(id, user_id FK, kind[donnees_sante|llm_externe|chat_contexte_ecg], granted BOOL, created_at)
chat_sessions(id, user_id FK, title, created_at, updated_at, urgence BOOL)
chat_messages(id, session_id FK, role[user|assistant|system_event], content, sources JSON, created_at)
triage_outcomes(id, user_id FK, session_id FK, issue[benin|ecg_conseille|urgence], resume, created_at)
ecg_requests(id, user_id FK, session_id FK, outcome_id FK, motif, statut[en_attente|recu|annule],
             created_at, updated_at, ecg_record_id FK NULL)
ecg_records(id, user_id FK, stored_name, original_ext, sha256, fs, unite, n_points, qc JSON,
            qc_statut, request_id FK NULL, created_at)
predictions(id, user_id FK, ecg_record_id FK, modele, modele_version, probabilites JSON, seuils JSON,
            positifs JSON, mesures JSON, resume JSON, explication JSON, explication_statut
            [pending|done|error], rapport_llm JSON, created_at)
symptom_entries(id, user_id FK, type, intensite 1-10, contexte, note, created_at)
audit_log(id, user_id NULL, action, target, created_at, ip_hash)
share_links(id, user_id FK, token_hash, expires_at, revoked_at, created_at)  -- prévu, non exposé
```

Chaque table patient porte `user_id` ; toutes les requêtes filtrent sur l'utilisateur courant. Une ressource d'un autre patient renvoie **404** (et non 403, pour ne pas révéler son existence).

## 4. Routes de l'API (préfixe `/api`)

| Domaine | Routes |
|---|---|
| auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET /auth/csrf` |
| patients | `GET/PUT /patients/me/profile`, `GET/POST /patients/me/consents`, `GET /patients/me/export` (JSON), `DELETE /patients/me` |
| chat | `GET/POST /chat/sessions`, `GET/DELETE /chat/sessions/{id}`, `POST /chat/sessions/{id}/messages`, `POST /chat/sessions/{id}/explain-result` |
| ecg | `GET /ecg/requests/active`, `POST /ecg/requests/{id}/cancel`, `POST /ecg/upload`, `GET /ecg/records`, `GET /ecg/records/{id}`, `GET /ecg/records/{id}/signal`, `GET /ecg/predictions/{id}`, `GET /ecg/predictions/{id}/explanation`, `POST /ecg/predictions/{id}/rapport`, `GET /ecg/template.csv`, `GET /ecg/models` |
| history | `GET /history/timeline`, `GET /history/dashboard`, `GET/POST /history/symptoms`, `DELETE /history/symptoms/{id}` |
| reports | `GET /reports/predictions/{id}.pdf`, `GET /reports/consultation.pdf`, `GET /reports/emergency` |

## 5. Choix techniques

- **FastAPI + SQLAlchemy 2 + Alembic** : continuité avec l'API existante. SQLite en développement (`DATABASE_URL`), PostgreSQL en production sans changement de code.
- **Authentification** : Argon2id (`argon2-cffi`), JWT HS256 dans un cookie `httpOnly`, `SameSite=Lax`, `Secure` en production. CSRF par *double submit* : le cookie `csrf_token` (lisible par le front) doit être recopié dans l'en-tête `X-CSRF-Token` pour toute requête qui modifie des données. Limitation de débit en mémoire (fenêtre glissante) sur la connexion, le chat et l'import.
- **Inférence** : les deux modèles sont chargés une fois au démarrage. La prédiction et les mesures sont synchrones (moins d'une seconde) ; l'explication (Integrated Gradients, plusieurs secondes) tourne dans un pool de threads, avec un statut `pending` / `done` / `error` en base.
- **Front** : React 19 + Vite + React Router. **CSS natif avec des tokens (custom properties)** plutôt que Tailwind : aucune étape de build en plus, mode sombre, Lecture facile et taille du texte gérés par des variables sur `<html>`, et code plus facile à relire pour l'équipe. Animations en CSS (désactivées par `prefers-reduced-motion` et en Lecture facile) plutôt que Framer Motion, pour alléger le bundle. **3D** : three + @react-three/fiber + drei, chargés en différé, avec un **cœur procédural** (aucun modèle externe à licencier). Visualiseur ECG en SVG fait maison (zoom, déplacement, carte de chaleur). Police **Atkinson Hyperlegible** (OFL), auto-hébergée via `@fontsource`.
- **Tests** : pytest (backend), Vitest (front), Playwright (3 parcours E2E).

## 6. Plan des écrans

- `/` Accueil public : hero avec cœur 3D et tracé ECG animé, 3 piliers, comment ça marche, transparence IA, confidentialité, FAQ, appel à l'action. Bandeau 190 permanent.
- `/connexion`, `/inscription` (avec consentement explicite aux données de santé).
- `/espace` Tableau de bord : demande d'ECG en attente, dernier état, dernière prédiction, courbes FC / QTc / QRS, chronologie résumée.
- `/espace/assistant` (et `/espace/assistant/:id`) : chat, progression de l'orientation, carte de synthèse, alerte urgence plein écran, voix.
- `/espace/ecg/import` : assistant d'import en 3 étapes.
- `/espace/ecg/:predictionId` : résultat (langage simple, détails repliables, visualiseur, vue 3D facultative, PDF).
- `/espace/ecg/comparer` : comparaison de deux ECG.
- `/espace/journal` : journal de symptômes.
- `/espace/chronologie` : chronologie complète.
- `/espace/profil` : profil, fiche urgence, consentements, export et suppression des données.
- `/espace/urgence` : fiche urgence (aussi accessible en un geste depuis l'en-tête).
