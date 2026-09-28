# 0.10.1 — Le poids des bascules : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Bloc de fin :
`Chantier: 0.10.1`. Toute commande Docker sous `deploy` ; aucune sous
`root`. Chaque lot mesure le disque avant et après (`df -h /`,
`docker system df`) et l'écrit au journal.

## Lot 1 — l'urgence (sur accord)

1. `.dockerignore` : `.build/*` exclu, `.build/typst*` réinclus. Bascule ;
   vérifier que l'image porte `typst` et fonctionne.
2. `docker builder prune -af` ; `docker image prune -f` (les `<none>`).
   Mesurer.

## Lot 2 — la bascule fait son ménage

1. `scripts/bascule.sh` : après la santé, supprimer l'ancienne `prev`
   orpheline ; élaguer le cache au-delà du plafond.
2. Mesurer sur trois bascules : ce qui reste après chacune.

## Lot 3 — un cache qui se réutilise

1. `Dockerfile` : `RUN --mount=type=cache` pour `npm ci` et `next build`.
2. Mesurer : taille ajoutée et durée, par bascule.

## Lot 4 — les sauvegardes hors de l'arbre

1. `scripts/migrer-sis.mjs` : dossier d'exploitation par défaut, rotation.
2. Déplacer les sauvegardes existantes ; `AGENTS.md` et
   le coffre le disent.

## Lot 5 — l'alerte

Contrôle du disque, seuils, courrier.

## Lot 6 — le fond

Étude présentée à Sadik (plan § 3.6), sans construire.
