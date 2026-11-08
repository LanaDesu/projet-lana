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

## Backlog
- P1 : EXP HSR + cônes de lumière ; P5X (aucune base fiable) ; coûts d'armes Genshin ; Capturing Radiance dans le modèle.
- P1 : saisie manuelle des vœux P5X ; multi-comptes UIGF.
- P2 : plus de recommandations de builds ; thème clair amélioré ; pools séparés dans la simulation P5X.
