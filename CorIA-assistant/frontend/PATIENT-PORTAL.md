# Espace patient CorIA

Cette première version fonctionne avec le backend existant. Aucune base de données serveur ni authentification n'a été ajoutée.

## Accueil public et accès

L'ouverture du site affiche maintenant l'accueil public. `src/Website.jsx` gère la présentation, la connexion et l'inscription, avec des routes dans le fragment d'URL pour fonctionner sans configuration serveur supplémentaire :

- `#/` : accueil, solution, parcours ECG, étapes et questions fréquentes.
- `#/connexion` : formulaire de connexion.
- `#/inscription` : formulaire d'inscription avec confirmation du mot de passe.
- `#/espace` : démonstration de l'espace patient existant.
- `#/espace/ecg` : accès direct à la bibliothèque ECG de démonstration.

Les formulaires valident les champs mais ne créent aucun compte, n'envoient aucun identifiant et n'enregistrent aucun mot de passe. Après validation, ils indiquent que l'authentification reste à connecter et proposent l'espace de démonstration. Cet accès n'est pas une protection d'accès aux données : les données locales restent partagées par les personnes utilisant le même navigateur. Une future authentification devra isoler les données de chaque patient côté serveur.

Le parcours ECG est mis en avant sur l'accueil. Le dépôt PDF est disponible, l'analyse IA est explicitement annoncée comme une prochaine étape. Les aperçus graphiques sont illustratifs et ne contiennent aucun résultat clinique.

`src/Website.css` contient les styles de ces nouvelles pages. Les illustrations sont construites en SVG ; aucune photo n'est nécessaire pour utiliser le site. Le logo définitif et une éventuelle photographie médicale pourront remplacer ces visuels sans modifier la navigation.

## Démarrage

Depuis la racine, dans un terminal :

```powershell
python -m uvicorn coria.api:app --reload --port 8000
```

Dans un autre terminal :

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Ouvrir l'adresse indiquée par Vite, normalement http://localhost:5173. Le backend autorise les origines localhost:5173 et 127.0.0.1:5173. Si ce port est occupé, libérer le port ou ajuster la configuration CORS du backend.

## Fonctionnalités

- Accueil : accès aux fonctionnalités, nombre de documents, dernières discussions, prénom du profil.
- Assistant : API existante, saisie libre, propositions modifiables, indicateur de réponse, sources et alertes d'urgence. Les propositions sont choisies côté interface à partir de la dernière question en français ; elles ne sont pas générées par le modèle. Les formulations inconnues proposent des réponses neutres.
- Discussions : recherche dans les messages, réouverture et suppression avec confirmation. Les sessions serveur restent en mémoire ; leur expiration permet toujours de lire l'historique local et invite à démarrer une nouvelle discussion.
- Documents : sélection ou glisser-déposer, vérification PDF et limite de 15 Mo, consultation, téléchargement et suppression. Aucun appel d'analyse IA n'est réalisé.
- Dossier : coordonnées facultatives d'un proche, antécédents, traitements, allergies et notes. L'enregistrement est explicite. Le dossier n'est pas injecté dans les conversations.

## Stockage et futures intégrations

`localStorage` conserve `coria.chats` et `coria.profile`. IndexedDB (`coria-patient`, store `documents`) conserve les fichiers PDF. Il s'agit de données locales au navigateur, sans compte, synchronisation ou sauvegarde serveur. Effacer les données du site supprime ces informations. Les messages envoyés au chat continuent à être traités par le backend et Groq.

`src/storage.js` isole le stockage des PDF pour son futur remplacement par une API. Les propositions sont dans `src/suggestions.js`. L'URL de l'API peut être définie par `VITE_API_URL` dans l'environnement Vite ; ne jamais y placer de clé Groq. Les icônes et l'illustration sont des SVG intégrés, sans dépendance supplémentaire. Les polices Google Fonts ont un remplacement système si le réseau n'est pas disponible.

## Vérification

```powershell
npm.cmd test
npm.cmd run build
```

Parcours manuel : ouvrir le chat, choisir et modifier une proposition, envoyer un message, changer de page puis retrouver la discussion ; enregistrer un profil puis recharger ; ajouter un PDF puis recharger, consulter et supprimer ; rechercher et supprimer une discussion ; vérifier sur mobile et au clavier. Pour le test de session expirée, redémarrer le backend puis envoyer un message dans une ancienne discussion.
