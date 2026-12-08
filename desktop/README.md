# GachaDesk — application Windows

## Obtenir l'installateur sans rien installer (GitHub)
1. Dans Emergent, cliquez sur « Save to GitHub ».
2. Sur GitHub, ouvrez l'onglet **Actions** → « Build Windows installer » (lancé automatiquement à chaque envoi, ou « Run workflow »).
3. À la fin (~10 min), téléchargez l'artefact **GachaDesk-Setup** (zip contenant `GachaDesk Setup 1.0.0.exe`), puis lancez-le.
   Windows SmartScreen peut afficher « éditeur inconnu » (application non signée) : « Informations complémentaires » → « Exécuter quand même ».

## Générer l'installateur sur votre PC (Windows 10/11)
Prérequis : Node.js 20 et Yarn (`npm i -g yarn`).
```
cd desktop
yarn install
yarn dist
```
L'installateur se trouve dans `desktop/dist/`. Lancer sans installer : `yarn start`.

## Fonctionnement
- Données stockées localement. Export/Import JSON dans Paramètres.
- Fermer la fenêtre la réduit dans la barre système (rappels + synchro continuent). « Quitter » depuis l'icône.
- Démarre avec Windows, discrètement dans la barre système (désactivable dans Paramètres).
- Pity : lecture du lien d'historique dans le cache/journal du jeu (lecture seule), synchro au lancement, chaque jour et à la fermeture d'un jeu.
- HoYoLAB : connexion sur la page officielle dans une fenêtre isolée ; seul le cookie de session est conservé par Electron, jamais le mot de passe. Sert au pseudo, UID et niveau.

## Mises à jour automatiques (GitHub)
- Chaque push sur `main`/`master` lance `.github/workflows/build-windows.yml` : version `1.0.<numéro de build>`, installateur + `latest.yml` (empreinte sha512) publiés dans une **Release GitHub**.
- L'application installée vérifie les Releases au démarrage puis toutes les 4 h, télécharge la nouvelle version, vérifie son empreinte sha512, affiche une notification et l'installe au redémarrage (bouton « Redémarrer » dans la barre latérale).
- Données, paramètres et connexions HoYoLAB/Steam sont dans `%APPDATA%\GachaDesk` et ne sont jamais effacés par une mise à jour.
- « Version préc. » réinstalle la Release précédente (même vérification) et ignore la version fautive jusqu'à la suivante.
- Le dépôt doit être **public** (le programme de mise à jour lit les Releases sans jeton). Dans Settings › Actions › General, autoriser « Read and write permissions ».
- Installer une dernière fois manuellement le setup généré par ce workflow (les anciennes versions n'ont pas le module de mise à jour).
