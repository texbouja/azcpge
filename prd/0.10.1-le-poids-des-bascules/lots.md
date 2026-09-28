# 0.10.1 — Le poids des bascules : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Bloc de fin :
`Chantier: 0.10.1`. Toute commande Docker sous `deploy` ; aucune sous
`root`. Chaque lot mesure le disque avant et après (`df -h /`,
`docker system df`) et l'écrit au journal.

## Lot 1 — l'urgence (sur accord) *(fait)*

Livré (`1ce0ac4c`) : 144 Go → 47 Go ; contexte de construction 80 Mo, sans
sauvegardes, `typst` présent dans l'image.

1. `.dockerignore` : `.build/*` exclu, `.build/typst*` réinclus. Bascule ;
   vérifier que l'image porte `typst` et fonctionne.
2. `docker builder prune -af` ; `docker image prune -f` (les `<none>`).
   Mesurer.

## Lot 2 — la bascule fait son ménage *(fait)*

Livré (`74816e58`, `2e850c94`) : sur quatre bascules, disque stable (51-52 Go),
cache sous le plafond (6-7,4 Go), aucune image orpheline après chacune.

1. `scripts/bascule.sh` : après la santé, supprimer l'ancienne `prev`
   orpheline ; élaguer le cache au-delà du plafond.
2. Mesurer sur trois bascules : ce qui reste après chacune.

## Lot 3 — un cache qui se réutilise *(laissé de côté, Sadik, 28 sept.)*

1. `Dockerfile` : `RUN --mount=type=cache` pour `npm ci` et `next build`.
2. Mesurer : taille ajoutée et durée, par bascule.

## Lot 4 — les sauvegardes hors de l'arbre *(fait)*

Livré (`804c706a`) : volume `sis-sauvegardes`, `pg_dump` éprouvé par une
restauration ; les 67 anciennes passées, vérifiées, effacées de `.build/`.

1. `scripts/migrer-sis.mjs` : dossier d'exploitation par défaut, rotation.
2. Déplacer les sauvegardes existantes ; `AGENTS.md` et
   le coffre le disent.

## Lot 5 — l'alerte *(fait)*

`scripts/veiller-sur-le-disque.sh` (crontab d'`ubuntu`, quinze minutes) :
alerte ntfy à 75 %, ménage sûr et compte rendu à 85 %.
`scripts/menage-disque.sh` : `--dire`, `--sur`, `--profond`.
`scripts/alerter.sh` : le canal, un envoi par six heures et par état. La
sentinelle de Stalwart y passe. Sujet ntfy dans un fichier du coffre.

## Lot 6 — le fond *(repris par 0.10.2, la séparation dev/prod)*

Étude présentée à Sadik (plan § 3.6), sans construire.
