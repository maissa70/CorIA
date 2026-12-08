# CorIA

CorIA est un projet de recherche et d'expérimentation sur l'analyse d'ECG 12 dérivations avec des réseaux de neurones. Il utilise le jeu de données PTB-XL à 100 Hz et compare un ResNet1D et un Transformer pour une classification multilabel en cinq super-classes :

| Code | Signification |
| --- | --- |
| `NORM` | ECG normal |
| `MI` | Infarctus du myocarde |
| `STTC` | Anomalies ST/T |
| `CD` | Troubles de conduction |
| `HYP` | Hypertrophie |

Le projet comprend aussi du prétraitement d'ECG, des mesures descriptives et des méthodes d'explication locale. **Il s'agit d'un projet de recherche/pédagogique, pas d'un dispositif médical ni d'un outil de diagnostic.**

## Contenu du dépôt

```text
.
├── 02_entrainement_v1.ipynb  # Notebook d'entraînement, d'évaluation et d'export
├── code/
│   ├── coria_models.py        # ResNet1D, Transformer et registre des modèles
│   ├── coria_utils.py         # Entraînement, augmentation, calibration et métriques
│   └── predictor.py           # Inférence CPU/GPU et prédicteur autonome
├── src/
│   ├── ecg_preproc.py         # Lecture, harmonisation, filtre, normalisation, QC, mesures
│   ├── explain.py             # Attributions et visualisations locales
│   └── mesures.py             # Interface de calcul et contrôle des mesures
├── data/                      # Données d'entraînement et métadonnées
└── artefacts/                 # Poids, configurations, calibrations et résultats
```

### Données et artefacts

- `data/X_100hz.npy` : 21 799 ECG, tableau float32 de forme `(21799, 12, 1000)`.
- `data/y_super.npy` : étiquettes multilabel pour les cinq super-classes.
- `data/y_rythme.npy` : étiquettes rythmiques optionnelles.
- `data/meta.parquet` : métadonnées (identifiants, âge, sexe, folds, codes SCP et indicateurs de qualité).
- `data/norm_stats.json` : statistiques de normalisation calculées sur les folds d'entraînement.
- `artefacts/resnet1d_v1_crop_cosine_nopw_ens/` et `artefacts/transformer/` : ensembles entraînés et fichiers nécessaires à l'inférence (`weights.pt`, `cfg.json`, `calibration.json`, code modèle et prédicteur).
- `artefacts/comparaison_phase1/` et `artefacts/explications/` : bilans et résultats expérimentaux.

Les données alignées par index sont `X_100hz.npy`, `y_super.npy`, `y_rythme.npy` et les lignes de `meta.parquet`. Les signaux utilisent l'ordre des dérivations `I, II, III, AVR, AVL, AVF, V1, V2, V3, V4, V5, V6`.

## Architecture et flux

Le notebook est le point d'entrée de l'entraînement : il charge les tableaux et les métadonnées, construit les splits par fold, entraîne les modèles, calibre leurs logits, fixe les seuils puis exporte les artefacts.

Le flux d'inférence est :

1. Charger un ECG et le convertir en 12 dérivations, 100 Hz et 10 secondes.
2. Filtrer entre 0,5 et 40 Hz, puis normaliser avec les statistiques du train.
3. Passer le signal dans les modèles de l'ensemble et moyenner leurs logits.
4. Appliquer la calibration sauvegardée, puis comparer chaque probabilité à son seuil de classe.

Les fonctions d'entraînement et les architectures sont dans `code/`. Le prétraitement et les outils d'explication/mesure sont dans `src/`. Il n'y a pas de serveur HTTP, d'interface web, de base de données relationnelle ni de clé de service externe.

Les configurations finales utilisent les folds 1–8 pour l'entraînement, le fold 9 pour la validation/calibration et le fold 10 pour le test. L'inférence exportée utilise des fenêtres de 250 points avec un pas de 125 et une moyenne des logits des fenêtres. La calibration est propre à chaque artefact : ne pas réutiliser celle d'un autre modèle.

## Installation

Python 3.10 ou plus récent est nécessaire. Depuis la racine du dépôt, créer un environnement virtuel et installer les dépendances :

```powershell
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Cette méthode n'active pas l'environnement et évite les restrictions d'exécution des scripts PowerShell. Pour l'activer dans la session courante à la place, vous pouvez autoriser les scripts uniquement pour cette session, puis l'activer :

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

PyTorch peut nécessiter une installation adaptée au système et au GPU. Si le choix proposé par `requirements.txt` n'est pas compatible avec votre plateforme, installer d'abord la version de PyTorch recommandée sur le site officiel de PyTorch, puis installer les autres dépendances.

### Lancer le notebook

```powershell
.\.venv\Scripts\jupyter.exe notebook 02_entrainement_v1.ipynb
```

Le notebook a été conçu pour Google Colab et contient des cellules spécifiques à Colab (montage Drive, téléchargement de fichiers et commandes `%pip`). L'entraînement complet peut nécessiter un GPU et une adaptation des chemins pour une exécution locale.

## Inférence locale

L'exemple suivant prétraite un ECG lu depuis un format supporté, utilise le fichier de normalisation du dépôt et charge l'ensemble ResNet1D exporté :

```python
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path("src").resolve()))
sys.path.insert(0, str(Path("code").resolve()))

from ecg_preproc import preprocess
from predictor import CorIAPredictor

stats = json.loads(Path("data/norm_stats.json").read_text(encoding="utf-8"))
x_norm, rapport_qc, x_mv = preprocess(
    "chemin/vers/ecg.csv",  # WFDB (.hea/.dat), CSV ou NPY
    fs=100,                 # nécessaire pour un CSV sans colonne temps ou un NPY sans JSON associé
    units="mV",             # à préciser si l'unité n'est pas indiquée dans le fichier
    norm_stats=stats,
)

predictor = CorIAPredictor(
    "artefacts/resnet1d_v1_crop_cosine_nopw_ens",
    device="cpu",
)
resultat = predictor.predict(x_norm)
print(rapport_qc["statut"])
print(resultat)
```

`predict()` attend un ECG **déjà normalisé**, de forme `(12, 1000)`. Chaque classe renvoyée contient le logit, la probabilité calibrée, le seuil et le booléen `positif`. Les formats d'entrée et leurs options sont documentés dans `src/ecg_preproc.py`.

## Entraînement et évaluations

L'entraînement, les augmentations, le choix du checkpoint, les métriques et la calibration sont implémentés dans `code/coria_utils.py`. Les architectures sont dans `code/coria_models.py`. Le notebook orchestre les expériences et l'export.

Les bilans disponibles sont :

- `artefacts/comparaison_phase1/bilan_phase1.md` : comparaison CNN/Transformer, métriques et temps d'inférence ;
- `artefacts/explications/bilan_phase2.md` : résultats et limites des explications locales.

Ces résultats sont ceux des artefacts présents dans le dépôt et peuvent différer après réentraînement.

## Mesures et explications

- `src/mesures.py` expose `mesurer_ecg()` et `mesurer_fichier()` pour des mesures descriptives (FC, intervalles RR/PR/QRS/QT, QTc et axe du QRS).
- `src/explain.py` expose `explain()` et plusieurs méthodes d'attribution : Integrated Gradients, Grad-CAM pour le CNN, attention rollout pour le Transformer et occlusion.
- Les mesures dépendent de la détection des repères et de la fréquence d'échantillonnage. À 100 Hz, un échantillon représente 10 ms.
- Les explications représentent une influence numérique du signal sur le modèle, pas une localisation diagnostique validée.

## Configuration et limites connues

- Les paramètres d'entraînement et les options d'inférence sont dans les `cfg.json` exportés ; les calibrations et seuils sont dans `calibration.json`.
- Le fichier de normalisation livré est `data/norm_stats.json`. `src/ecg_preproc.py` cherche par défaut un `norm_stats.json` à côté du module ; pour cette disposition du dépôt, charger les statistiques de `data/` et les fournir à `preprocess(..., norm_stats=stats)` comme dans l'exemple ci-dessus.
- `src/ecg_preproc.py` peut charger des seuils QC depuis `src/qc_seuils.json`, mais ce fichier n'est pas livré : les seuils par défaut sont utilisés.
- Le notebook contient des hypothèses et chemins Colab susceptibles d'être anciens ; vérifier les tailles et l'alignement des fichiers de données avant de lancer un entraînement.
- Les copies de `predictor.py` et `coria_models.py` présentes dans les dossiers d'artefacts sont des versions autonomes exportées. Modifier le code dans `code/` ne met pas à jour les artefacts déjà exportés.

