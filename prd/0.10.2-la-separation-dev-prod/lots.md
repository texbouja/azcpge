# 0.10.2 — La séparation dev/prod : exécution des lots

Écrit pour le modèle qui exécute. **Le plan fait foi.** Bloc de fin :
`Chantier: 0.10.2`. Chaque lot mesure ce qu'il affirme et l'écrit au
journal. Les poses système du poste sont de Sadik.

## Lot 1 — le poste de dev

1. Ubuntu 24.04 LTS posé par Sadik (pilote NVIDIA compris).
2. Commandes pour Sadik (`apt`) : Docker du dépôt officiel (moteur,
   `buildx`, `compose`), aligné sur la version du VPS ; groupe `docker` ;
   `mise`.
3. Node 24 par `mise` ; clone du dépôt ; `npm ci` ; gates au vert.
4. Claude Code sur le poste ; Playwright natif, une épreuve.

## Lot 2 — l'environnement d'essai

1. `docker-compose.essai.yml` : Stalwart v0.16.19, PostgreSQL 16, le socle
   (image construite localement), sur un domaine d'essai.
2. Amorçage : domaine, comptes de rôles, arborescence du compte `lms`
   (`scripts/poser-l-arborescence-lms.ts`), migrations.
3. Données fictives : un centre type, généré par script, rejouable.
4. Les épreuves Playwright visent l'essai, plus la production.

## Lot 3 — le registre en production

1. `registry:2` sous `deploy`, écoute `127.0.0.1`, volume nommé
   `registre` ; élagage (garder les N dernières étiquettes, `garbage-collect`).
2. Tunnel SSH depuis le poste ; une poussée et un tirage d'essai mesurés.

## Lot 4 — construire et publier (poste)

1. `scripts/publier.sh` : gates, construction x86_64, étiquette
   (`git describe`), poussée par le tunnel.
2. Les migrations et scripts Node dans l'image (`.dockerignore`,
   `Dockerfile`), éprouvés par `docker run --rm`.

## Lot 5 — installer (production)

1. `scripts/installer.sh <étiquette>` sous `deploy` : sauvegarde
   (`sauvegarder-sis.sh`), tirage, `compose up` à l'étiquette, santé ; en
   cas d'échec, l'étiquette précédente ; le journal des étiquettes posées.
2. Migrations par l'image installée. Ménage (0.10.1) et veille inchangés.

## Lot 6 — la bascule de méthode

1. `AGENTS.md` : la règle d'or réécrite (sur décision de Sadik).
2. La production : copie d'exploitation à l'étiquette ; retrait de
   `node_modules`, `.next`, `bascule.sh` ; l'agent ne travaille plus sur le
   VPS.
