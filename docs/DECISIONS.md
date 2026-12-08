# Décisions prises en autonomie

Chaque entrée indique le choix retenu, les alternatives et la raison. Dans le doute, l'option la plus prudente et la plus simple à défaire a été retenue.

| # | Choix | Alternatives | Raison |
|---|-------|--------------|--------|
| D1 | Le backend importe le code ML **en place** depuis `CorIA-prédiction/` (chemin `CORIA_ML_ROOT`), sans le copier. | Copier `src/`, `code/` et les artefacts dans `backend/ml/`. | Règle 2 : ne pas toucher au pipeline. Une seule source de vérité, et les artefacts (non versionnés) restent où ils sont. |
| D2 | Nouvel environnement `backend/.venv` en Python 3.12. | Réutiliser `CorIA-prédiction/.venv` (Python 3.9). | `reportlab` exige Python 3.10+ : le PDF ne fonctionnait pas avec l'ancien environnement. |
| D3 | CSS natif avec tokens ; animations en CSS. | Tailwind + Framer Motion. | Moins de dépendances, bundle plus léger. Lecture facile, taille du texte et mode sombre se pilotent simplement par des variables CSS. |
| D4 | Cœur 3D **procédural** (géométrie générée dans le code). | Modèle glTF CC0 / CC-BY téléchargé. | Aucune question de licence ni de provenance, aucun fichier lourd à charger. |
| D5 | Issue d'orientation déterminée par une balise que le LLM ajoute en fin de réponse (`[ORIENTATION:ECG]`, `[ORIENTATION:BENIN]`), retirée avant affichage, **plus** une détection par expressions régulières de « faire un ECG » dans la réponse. L'urgence vient toujours des règles déterministes ou de `[URGENCE]`. | Demander une sortie JSON structurée au LLM ; ou classer la conversation par un second appel. | Une seule requête au LLM, réponse naturelle préservée, et une double sécurité si la balise est oubliée. |
| D6 | Une ressource d'un autre patient renvoie **404**. | 403. | Ne révèle pas l'existence de la ressource. |
| D7 | CSRF par *double submit cookie*. | Jeton synchronisé stocké côté serveur. | Sans état côté serveur, simple à tester. Complète `SameSite=Lax`. |
| D8 | Limitation de débit **en mémoire** (par IP et par utilisateur). | Redis, slowapi. | Pas de service supplémentaire en développement. À remplacer par Redis en production multi-processus (noté dans le rapport final). |
| D9 | Explications en tâche de fond par un `ThreadPoolExecutor` (2 workers), statut en base. | Celery / RQ. | Aucun broker à installer. Si le serveur redémarre pendant un calcul, l'explication passe en `error` au démarrage et peut être relancée. |
| D10 | Méthode d'explication par défaut : `ig_zero` (Integrated Gradients), comme dans l'interface Streamlit. | Grad-CAM, rollout, occlusion. | Commune aux deux modèles et déjà utilisée dans l'existant. |
| D11 | Si le QC est « inexploitable », la prédiction est calculée mais **ni stockée ni renvoyée** : seul le rapport QC et les consignes sont conservés. | La stocker en la masquant. | Règle 1 : aucune prédiction ne doit pouvoir être affichée, même par erreur. |
| D12 | Fichiers ECG stockés dans `backend/storage/ecg/` (hors du dossier web, ignoré par Git) sous un nom aléatoire ; WFDB stocké en paire `.hea` / `.dat` sous le même nom aléatoire. | Stocker le binaire en base. | Simple à purger lors de la suppression du compte, n'alourdit pas la base. |
| D13 | Suppression du compte = suppression **réelle** des données (base + fichiers), seule une ligne anonymisée d'audit est conservée. | Suppression logique. | Droit à l'effacement (loi 2004-63, RGPD). La confirmation se fait en retapant son adresse e-mail. |
| D14 | Le chat « Explique-moi mon résultat » exige le consentement `chat_contexte_ecg` (en plus de `llm_externe`) ; seul un résumé anonyme (mêmes données que `construire_entree`) est transmis. | Transmettre l'explication complète. | Minimisation des données et mêmes règles de prudence que `rapport_llm.py`. |
| D15 | Avancement de l'orientation calculé par heuristique (thèmes abordés dans les messages du patient : motif, début / durée, circonstances, intensité, symptômes associés, antécédents, traitements). | Demander au LLM un état structuré. | Déterministe, gratuit, testable. Indicatif seulement. |
| D16 | Le CSV de saisie accepte une colonne temps optionnelle ; sans elle, la fréquence saisie à l'étape 2 (100 Hz par défaut) est transmise à `preprocess()`. | Imposer la colonne temps. | Comportement déjà prévu par `load_ecg`. |
| D17 | Tests de bout en bout Playwright sur Chromium seulement, avec Groq remplacé par un faux client côté serveur (`CORIA_FAKE_LLM=1`). | Appels Groq réels. | Tests reproductibles, sans clé ni coût. |
| D18 | En développement, le schéma est créé au démarrage (`create_all`) ; en production, `alembic upgrade head` (migration initiale fournie). | Uniquement Alembic. | Démarrage en une commande sous Windows, sans étape de migration à retenir. |
| D19 | Sans consentement « IA externe », le chat n'appelle pas Groq : il l'explique au patient, et les règles de drapeaux rouges (190) continuent de fonctionner. | Bloquer le chat (403). | Le filet de sécurité 190 ne dépend jamais d'un service externe ni d'un consentement. |
| D20 | Les tests utilisent SQLite en mémoire (connexion partagée). | Fichier SQLite temporaire. | ~3 s par test avec un fichier sous Windows, contre 6 s pour toute la suite en mémoire. |
