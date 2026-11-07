# GachaDesk — application Windows

## Générer l'installateur (.exe) sur Windows 10/11
Prérequis : Node.js 18+ et Yarn (`npm i -g yarn`).

```
cd desktop
npm install
npm run dist
```
L'installateur se trouve dans `desktop/dist/GachaDesk Setup 1.0.0.exe`.

Lancer sans installer : `npm start`.

## Notes
- Données stockées localement (stockage de l'application). Export/Import JSON dans Paramètres.
- Fermer la fenêtre la réduit dans la barre système : les rappels continuent. « Quitter » depuis l'icône.
- Aucune connexion aux comptes de jeu, aucun mot de passe, aucune modification de fichiers du jeu.
- Ajouter un jeu : une entrée dans `frontend/src/lib/games.js` + un pack de données dans `frontend/src/data/`.
