# Rapport final : fusion CorIA

Branche : `fusion-coria` (rien n'a été poussé, `main` n'a pas été modifiée). Les dossiers d'origine `CorIA-assistant/` et `CorIA-prédiction/` sont conservés ; `code/`, `data/` et `artefacts/` n'ont été ni modifiés ni supprimés.

Les choix faits face aux ambiguïtés sont dans [DECISIONS.md](DECISIONS.md) (D1 à D29). L'architecture cible et l'audit initial sont dans [ARCHITECTURE.md](ARCHITECTURE.md).

---

## 1. Travail réalisé, phase par phase

| Phase | Commit | Contenu |
|---|---|---|
| 0. Audit et plan | `3d67db2` | Audit des deux projets (15 incohérences relevées), arborescence cible, schéma de base, routes, choix techniques : `docs/ARCHITECTURE.md`, `DECISIONS.md`, `PROGRESSION.md`. |
| 1. Backend unifié | `9d7ef54` | Application FastAPI `backend/app`. Triage (drapeaux rouges, RAG, questions) repris avec ses 64 tests. Le wrapper ML charge chaque modèle avec **son** `coria_models.py`, sans toucher au pipeline. Rôle « médecin cardiologue virtuelle » conforme à la règle 3, avec réponse honnête à « est-ce un humain ? » (testée). Réponse toujours en arabe standard (fusha) si le message est en arabe ou en dialecte tunisien. Une seule `GROQ_API_KEY` côté serveur, `.env.example` unique. |
| 2. Données et sécurité | `e9e787e` | SQLAlchemy 2 + Alembic (migration initiale). Mots de passe Argon2id. Session JWT en cookie httpOnly et CSRF double-submit. Limitation de débit. Consentements (données de santé, IA externe, contexte ECG). Chat persistant, demande d'ECG persistante, audit sans donnée de santé. Isolation patient vérifiée côté serveur sur chaque route : la ressource d'un autre patient renvoie 404 (testé). |
| 3. Fichiers et inférence | `c2071ab` | Accepte seulement CSV, WFDB (.hea + .dat) et NPY. Vérifie la liste blanche, le contenu réel, les signatures binaires (refuse PDF, images, vidéo, zip, docx, fichiers renommés), la taille maximale et donne un nom aléatoire au fichier stocké. Le message de refus est mot pour mot celui exigé. Inférence et mesures. Si le QC est « inexploitable » : consignes seulement, aucune prédiction. Explications asynchrones. Rapport LLM avec validation des nombres. PDF patient. |
| 4. Interface de base | `d12ebd9` | Design system en CSS natif : thèmes, mode Lecture facile, taille du texte, police Atkinson Hyperlegible. Landing page avec cœur 3D procédural (repli image fixe). Pages de connexion et d'inscription. Bibliothèque PDF et toute mention PDF ou image retirées de l'ancien front. |
| 5. Assistant | `5bcaedd` | Chat refondu : urgence 190 en plein écran, barre de progression, synthèse, saisie et lecture vocales. Demande d'ECG persistante : elle reste visible après déconnexion et reconnexion. Une fois l'ECG importé, l'assistant reprend la conversation. |
| 6. Prédiction | `8959071` | Import en 3 étapes avec vérification côté front. Résultat en langage simple (conditionnel, « NORM ne permet pas d'exclure »). Visualiseur ECG interactif en SVG : zoom, déplacement, clavier, carte d'attribution. |
| 7. Suivi | `4f431ae` | Tableau de bord, chronologie, comparaison de deux ECG, journal de symptômes. Fiche de consultation PDF, fiche d'urgence. Export complet des données (JSON et PDF), suppression réelle du compte (loi 2004-63, RGPD). |
| 8. Accessibilité | `85ff420` | Audit axe-core sans violation sur 6 pages. Responsive. 3D chargée seulement sur ordinateur, au premier geste de l'utilisateur. Lighthouse : mobile 98 / 100 / 96, ordinateur 91 / 100 / 96 (performance / accessibilité / bonnes pratiques). README racine. |
| 9. E2E et documentation | (ce commit) | 3 parcours Playwright avec captures d'écran dans `docs/captures/`, ce rapport. |

---

## 2. Commandes Windows exactes

Toutes les commandes se lancent dans PowerShell, depuis la racine `projet IA _Coria`.

### Installation (une seule fois)

```powershell
copy .env.example .env
notepad .env                      # GROQ_API_KEY=..., CORIA_SECRET_KEY=<longue chaîne aléatoire>

cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\frontend
npm.cmd install
npx playwright install chromium   # seulement pour les tests E2E
cd ..
```

Le `.env` local existe déjà sur ce poste, avec la clé reprise de `CorIA-assistant/.env`.

### Lancement (deux terminaux)

```powershell
# Terminal 1 : API sur http://localhost:8000 (documentation : /docs)
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

```powershell
# Terminal 2 : interface sur http://localhost:5173
cd frontend
npm.cmd run dev
```

Pour une démonstration sans clé Groq, ajoutez `CORIA_FAKE_LLM=1` dans `.env`, puis relancez le terminal 1.

### Tests

```powershell
cd backend;  .\.venv\Scripts\python.exe -m pytest -q
cd frontend; npm.cmd test
cd frontend; npm.cmd run build
cd frontend; npm.cmd run e2e      # démarre lui-même l'API (port 8001, faux LLM) et le front (port 4174)
```

---

## 3. Parcours de test manuel

Fichier ECG d'essai : `backend/tests/fixtures/ecg_test_100hz.csv`. C'est un ECG 12 dérivations simulé, à 100 Hz.

1. **Accueil.** Ouvrez http://localhost:5173. Sur ordinateur, le cœur 3D apparaît au premier mouvement de souris (sur mobile, une image fixe). La bande d'urgence 190 est visible en haut.
2. **Lecture facile.** Activez le bouton « Lecture facile » : gros texte, phrases courtes, aucune animation ni 3D. Le réglage est conservé après rechargement. Désactivez-le, puis essayez A- / A / A+.
3. **Inscription.** Créez un compte. Le consentement « données de santé » est obligatoire ; cochez aussi « IA externe ».
4. **Rôle du chat.** Ouvrez l'Assistant et écrivez « Est-ce que je parle à un humain ? ». Attendu : la réponse dit honnêtement que c'est une IA médicale, puis la consultation continue.
5. **Arabe.** Écrivez « عندي وجيعة في صدري » (dialecte tunisien). Attendu : réponse en arabe standard (fusha).
6. **Urgence.** Écrivez « douleur thoracique intense qui irradie dans le bras gauche depuis 20 minutes ». Attendu : écran plein d'urgence avec le **190**, sans appel au LLM.
7. **Demande d'ECG.** Nouvelle conversation : décrivez des palpitations (début, durée, circonstances). Après quelques échanges, la médecin virtuelle demande un ECG et une carte « ECG demandé » apparaît.
8. **Persistance.** Déconnectez-vous puis reconnectez-vous. La demande est toujours visible sur le tableau de bord et un rappel s'affiche une fois.
9. **Refus de fichier.** Dans « Importer un ECG », déposez une image `.png`, puis un `.pdf` renommé en `.csv`. Attendu : le message exact « Ce fichier n'est pas un ECG numérique. Formats acceptés : CSV, WFDB (.hea + .dat) ou NPY. Demandez le fichier numérique au centre où vous avez fait l'examen. » Le front bloque le premier, le backend le second (code 415).
10. **Import valide.** Importez `ecg_test_100hz.csv` à 100 Hz. Attendu :
    - un résultat en langage simple, au conditionnel, avec le niveau de qualité ;
    - si NORM, la mention « ne permet pas d'exclure » ;
    - la demande passe à « reçue » et l'assistant reprend la conversation (« Vous avez importé l'ECG que je vous avais demandé… »).
11. **Visualiseur.** Zoom à la molette ou avec + / -, déplacement avec les flèches, info-bulle sur un segment. Une fois l'explication calculée, activez la carte d'attribution.
12. **Suivi.**
    - Importez un second ECG, puis ouvrez « Comparer ».
    - Ajoutez une entrée au Journal.
    - Vérifiez que la Chronologie affiche le tout.
    - Téléchargez le PDF du résultat et la fiche de consultation ; ouvrez la fiche d'urgence.
13. **Isolation.** Créez un second compte dans une fenêtre privée. Copiez l'URL d'un résultat du premier compte : attendu, « introuvable » (404).
14. **Données.** Dans Profil :
    - exportez les données en JSON et en PDF ;
    - retirez le consentement « IA externe » : le chat l'explique, et le 190 fonctionne toujours ;
    - supprimez le compte en retapant l'e-mail. Attendu : déconnexion, et la reconnexion échoue.

---

## 4. État des tests (dernière exécution)

| Suite | Résultat |
|---|---|
| Backend `pytest` | **120 réussis, 0 échec**. Détail : triage 64, fichiers et prédiction de bout en bout 22, authentification et isolation 12, prompt du chat 10, demande d'ECG 6, historique 3, wrapper ML 2, logs sans donnée de santé 1. |
| Front `vitest` | **24 réussis, 0 échec** (6 fichiers). |
| Build `vite build` | OK. |
| E2E Playwright (Chromium) | **3 réussis, 0 échec** : parcours complet (inscription → chat → demande → reconnexion → import → résultat), refus d'une image, Lecture facile. Audit axe-core WCAG 2.2 AA sans violation sur 6 pages. |
| Lighthouse 12 (build de production) | Mobile : performance 98, accessibilité 100, bonnes pratiques 96. Ordinateur : 91 / 100 / 96. |

Les 4 avertissements de pytest viennent de pandas, dans le code de `CorIA-prédiction`, qui n'a pas été modifié.

---

## 5. Décisions

Voir [DECISIONS.md](DECISIONS.md). Les plus structurantes :

- D1 : le code ML est lu sur place, sans copie ni modification ;
- D6 : orientation du chat par balises ;
- D7 : 404 pour les ressources d'un autre patient ;
- D11 : aucune prédiction stockée si le QC est inexploitable ;
- D19 : le 190 fonctionne sans consentement ni service externe ;
- D25 : seuil QTc selon le sexe, pour l'affichage seulement ;
- D28 : 3D seulement sur ordinateur.

---

## 6. Ce qui est incomplet ou limité

- **Groq réel non testé automatiquement.** Les tests et l'E2E utilisent un faux client (`CORIA_FAKE_LLM=1`). Le respect réel du rôle, de la fusha et des balises par le modèle Groq n'a été vérifié qu'à la lecture du prompt, pas sur un échantillon de conversations réelles.
- **Interface en français seulement.** Le chat répond en fusha, mais l'interface (menus, pages) n'est pas traduite en arabe. Le système i18n est prêt (`i18n.fr.js`), le fichier arabe et le sens RTL ne le sont pas.
- **Espace médecin absent.** Il n'existe que dans le modèle de données (rôle, table de partage `ShareLink`), sans route ni écran.
- **Limitation de débit en mémoire.** Elle ne survit pas au redémarrage et n'est pas partagée entre plusieurs processus ; prévoir Redis en production.
- **SQLite en développement**, avec `create_all` au démarrage. La migration Alembic existe mais n'a pas été essayée sur PostgreSQL.
- **PDF sans figure d'explication** : il liste seulement les dérivations influentes (D24).
- **Avancement de la consultation heuristique** (thèmes abordés), indicatif seulement (D15).
- **Explications en tâche de fond** (ThreadPool dans le processus) : une explication en cours est marquée « interrompue » si le serveur redémarre, et le patient peut la relancer.
- **ECG réels.** Les tests de bout en bout utilisent un ECG simulé (neurokit2) ; les formats WFDB et NPY sont testés sur des fichiers synthétiques. Aucun export réel d'un appareil tunisien n'a été essayé.
- **Pas de HTTPS ni de déploiement** : configuration de production documentée dans le README, mais non réalisée.
- **Validation clinique** : aucune. Le seuil de l'objectif Lighthouse sur ordinateur (91) est atteint de peu.
- **Anciens dossiers** : `CorIA-assistant/` a été retiré après validation de la fusion (son code est repris dans `backend/`) ; `CorIA-prédiction/` est conservé.
- **`PROMPT_CLAUDE_CODE_CorIA.md`** n'est pas versionné ; c'est à vous de choisir si vous l'ajoutez.

---

En attente de votre validation. Rien n'a été poussé sur GitHub.
