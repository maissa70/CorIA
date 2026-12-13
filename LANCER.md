# Lancer CorIA sur votre ordinateur (Windows)

Ce guide sert si vous avez reçu le dossier du projet et voulez simplement ouvrir l'application.

## 1. Installer les prérequis (une seule fois)

- **Python 3.12** : https://www.python.org/downloads/. À l'installation, cochez « Add Python to PATH ».
- **Node.js 20 ou plus récent** : https://nodejs.org/. Prenez la version « LTS ».

Vérifiez que le dossier `CorIA-prédiction\artefacts` est bien présent. Il contient les modèles d'analyse ECG ; sans lui, l'analyse ne fonctionne pas.

## 2. Configurer la clé (une seule fois)

À la racine du dossier, copiez `.env.example`, renommez la copie en `.env`, puis ouvrez-la avec le Bloc-notes :

- `GROQ_API_KEY` : collez la clé Groq (gratuite sur https://console.groq.com/keys) ;
- `CORIA_SECRET_KEY` : remplacez la valeur par une longue suite de caractères au hasard.

Sans clé Groq, mettez `CORIA_FAKE_LLM=1` : l'assistante donnera alors des réponses simulées, et le reste de l'application fonctionne normalement.

## 3. Installer les dépendances (une seule fois, environ 10 minutes)

Ouvrez **PowerShell** dans le dossier du projet (clic droit dans le dossier, puis « Ouvrir dans le terminal »), puis tapez :

```powershell
cd backend
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
cd ..\frontend
npm.cmd install
cd ..
```

## 4. Lancer l'application (à chaque fois)

Il faut **deux fenêtres PowerShell**, ouvertes toutes les deux dans le dossier du projet, et **les laisser ouvertes** pendant l'utilisation.

**Fenêtre 1, le serveur :**

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

Attendez le message `Application startup complete` (environ 20 secondes, le temps de charger les modèles).

**Fenêtre 2, l'interface :**

```powershell
cd frontend
npm.cmd run dev
```

Ouvrez ensuite **http://localhost:5173** dans votre navigateur, créez un compte et c'est parti.

Pour arrêter l'application, appuyez sur `Ctrl + C` dans chacune des deux fenêtres.

## Essayer l'analyse d'un ECG

Dans « Importer un ECG », choisissez un fichier d'exemple du dossier `CorIA-prédiction\exemples_test\`, par exemple `NORM_1.csv` ou `MI_1.csv`.

## En cas de problème

| Symptôme | Solution |
|---|---|
| `py` n'est pas reconnu | Réinstallez Python en cochant « Add Python to PATH ». |
| « l'exécution de scripts est désactivée » | Tapez d'abord `Set-ExecutionPolicy -Scope Process Bypass`. |
| Le port 8000 ou 5173 est déjà utilisé | Fermez l'autre programme, ou redémarrez l'ordinateur. |
| L'assistante ne répond pas | Vérifiez `GROQ_API_KEY` dans `.env`, ou mettez `CORIA_FAKE_LLM=1`. |
| L'analyse d'ECG échoue | Vérifiez que `CorIA-prédiction\artefacts` est présent. |

> CorIA est un projet étudiant. Ce n'est pas un dispositif médical et il ne pose aucun diagnostic. En cas de douleur dans la poitrine ou de malaise, appelez le **190**.
