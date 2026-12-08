# GachaDesk — PRD
## Problème initial
App desktop Windows (React + config Electron dans /app/desktop) pour suivre ressources, objectifs d'invocation, prévisions, rappels et préparation de personnages sur Genshin Impact, Honkai: Star Rail, Persona 5: The Phantom X. Stockage local uniquement, thème sombre avec accent par jeu. Ne jamais inventer de données ; ne jamais stocker de mots de passe.

## Architecture
- Frontend seul (pas de backend) : React, localStorage (gachadesk:v1), HashRouter, recharts, framer-motion.
- Modules de jeux : src/lib/games.js + packs src/data/*.js. Bannières : src/lib/bannerData.js (paimon.moe pour Genshin, hsr-banner-history pour HSR (dates de phase = ESTIMATION), P5X manuel), parser sûr src/lib/literal.js.
- Calculs : gachaMath (DP pity/soft pity/50-50), forecast, goals, simulate (Monte Carlo), planner (coûts Genshin vérifiés, farming).
- Electron : /app/desktop (npm run dist → installateur NSIS), barre système pour les rappels.

## Implémenté
- 2026-11 : MVP (tableau de bord, ressources, pity, import UIGF, prévisions 3 scénarios, rappels/notifications, planificateur personnages + farming + recommandations, export/import).
- 2026-11 : correctifs QA (validation sauvegarde, remount par jeu, dates locales, revenus ponctuels, rotation domaines…).
- 2026-11 : section 12 — onglet Bannières (actuelles/à venir/passées, accordéons, ajout/retrait objectif, possédé), calendrier mensuel + chronologie, historique des retours + estimation ESTIMATION, historique des vœux par bannière (fusion sans doublons), gestionnaire d'objectifs (priorités, dates, possédé, ressources, sync plan), comparaison + simulation multi-bannières, identité visuelle par jeu (fonds, emblèmes, polices), logo/accent personnalisables, transitions.

- 2026-11 : section 19 — suppression de toutes les images IA et emblèmes inventés ; médiathèque locale (IndexedDB) pour visuels officiels fournis par l'utilisateur (fond, logo, portraits, icônes matériaux ; fichier, lien direct ou import groupé par nom de fichier), cache hors ligne, voile sombre, fallback sobre ; compte à rebours animé par jeu sur le tableau de bord (objectif prioritaire).

- 2026-11 : pity distincte par bannière (Genshin perso/arme+point de destin/chroniques/permanent, HSR perso/cône/permanent, pity 4★), API officielle d'historique (lien authkey du jeu, fetch via process principal Electron), coûts HSR automatiques (StarRailRes : élévations, traces, traces mineures, crédits), validation d'objectifs accomplis, bouton « Valider les missions du jour », temps de jeu (saisie manuelle), illustrations communautaires opt-in (paimon.moe / StarRailRes).

- 2026-11 : HSR passe sur samsara (benlei/samsara-web, dates officielles jusqu'aux bannières annoncées), P5X via lufel.net (calendrier EN/JP, dates calculées = ESTIMATION, portraits), bannière permanente (standard) pour les 3 jeux, section « Personnages disponibles ou à venir » dans Objectifs, portraits HSR via StarRailRes (noms EN).

- 2026-11-08 : HSR recalé sur la version réelle (4.6 phase 2 en cours, 4.7 à venir) : regroupement par date, bannières « toute la version » (Himeko Nova, Pearl, Aeon Aha) et collab Fate vérifiées sur les annonces officielles (HSR_OFFICIAL dans bannerData.js), puce « Version actuelle », rafraîchissement auto (SCHEMA), objectifs reliés aux nouveaux ids (applyDb). Portefeuille éditable sur le tableau de bord (monnaie principale + tickets) ; cocher une mission ajoute sa récompense (+60 Genshin/HSR, P5X 0 réglable dans Prévisions), décocher la retire. Fonds et icônes officiels intégrés (public/official), favicon + titre par jeu, icône de barre des tâches Electron, icônes d'onglets.

## Backlog
- 2026-11-08 (2) : pity automatique — appli Windows : lien d'historique lu dans le cache du jeu (Genshin/HSR, méthode paimon.moe) ou le journal P5X (méthode lufel/P5X_Gacha_Link, lecture via p5x.iant.kr) ; synchro au lancement, quotidienne et à la fermeture du jeu (surveillance tasklist) ; lien collé, PowerShell (navigateur) et import UIGF/SRGF/export lufel ; fusion sans perte (lib/autoSync.js). Données bannières + pack HSR rafraîchis chaque jour. Objectifs : bannière déterminée par le nom, coût moyen + pire cas en monnaie, exemplaires (1 par défaut), cibles de bannière permanente modélisées sans garantie. Règles P5X Gold/Confirmed/Weapon Confirmed (non vérifiées).
- Non testé sur un vrai Windows : découverte des liens, surveillance des processus (noms d'exe P5X supposés).
- 2026-11-08 (3) : infos de compte (components/AccountBox.jsx, lib/profile.js) — UID lu depuis la synchro/import, pseudo + rang d'aventure / niveau de Pionnier + niveau du monde via Enka.Network (appli Windows, quotidien), P5X : lecture si présente dans l'historique sinon saisie ; affiché sur le tableau de bord et l'en-tête du jeu. EXP non affichée (choix utilisateur, aucune API).
- 2026-12-08 : Genshin — heures paimon.moe en UTC+8 (sauf début de version, heure serveur), numéro de phase (comme HSR), annonces 7.3 ajoutées tant que paimon ne les a pas (GENSHIN_OFFICIAL). Tableau de bord : synchro = comptes uniquement (HoYoLAB avec repli Enka, Steam). Steam (appli) : OpenID officiel vérifié + profil public (pseudo, heures P5X) ; UID/niveau P5X non accessibles via Steam, affiché clairement.
- 2026-11-08 (5) : relais serveur POST /api/relay (liste blanche HoYoverse/Enka/p5x.iant.kr, rien stocké, logs httpx coupés) → synchro web et profil Enka fonctionnent dans le navigateur ; dialogue « lien d'historique » depuis le tableau de bord au lieu de « Échec » ; garde-fous compte/UID, lien du mauvais jeu refusé. Steam P5X : impossible (aucune donnée exposée).
- 2026-11-08 (4) : appli de bureau — workflow GitHub Actions (.github/workflows/build-windows.yml, windows-latest → artefact GachaDesk-Setup .exe), icône appli/barre système (desktop/assets), démarrage avec Windows caché (--hidden, réglable), fermeture → barre système. Tableau de bord : « Tout synchroniser », bouton de synchro par jeu, connexion HoYoLAB (fenêtre officielle isolée, cookie de session uniquement → pseudo/UID/niveau Genshin+HSR, quotidien). P5X : pas de connexion de compte possible (aucune API), lien d'historique uniquement.
- P1 (iteration_5) : objectifs sur la bannière permanente comptent n'importe quel 5 étoiles comme la cible ; validations d'import héritées à revérifier.
- P1 : EXP HSR + cônes de lumière ; P5X (aucune base fiable) ; coûts d'armes Genshin ; Capturing Radiance dans le modèle.
- P1 : saisie manuelle des vœux P5X ; multi-comptes UIGF.
- P2 : plus de recommandations de builds ; thème clair amélioré ; pools séparés dans la simulation P5X.
