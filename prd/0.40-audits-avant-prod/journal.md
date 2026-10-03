# 0.40 — Journal

## 3 oct. 2026 — l'ouverture

**Contradiction — l'intention de Sadik s'appelle `draf.md`**, pas
`draft.md` (`prd/README.md`). Laissée telle : le fichier est à Sadik.

**Contradiction — pas de sauvegarde nocturne de la base SIS.**
`scripts/sauvegarder-sis.sh` n'est appelé que par `migrer-sis.mjs` ; ni la
crontab d'`ubuntu` ni celle de `deploy` ne le lancent. La crontab de
`deploy` porte en revanche `/usr/local/sbin/mpstar-backup-cron.sh`, la
sauvegarde de l'ancien MPStar (`/opt/mpstar`). Relevé à l'axe H.

**Contradiction — le Drive du centre sans quota.** 0.21 prévoyait 40 Go sur
le compte `lms` ; 0.10.1 (journal) a lu `maxDiskQuota` absent. Et les
pièces de tous les professeurs y vivent : un quota Stalwart par compte ne
peut pas tenir la cible par personne de Sadik (250 Mo / 1 Go). Axe F.

**Relevé de départ.** `mpstar.ma` en dur dans 55 fichiers hors `prd/`,
`docs/` et `locales/` (30 hors tests) ; 147 routes sous `app/api` ;
machine : 6 cœurs, 11 Go, 193 Go de disque (38 % pris) ; l'environnement
d'essai (`socle-essai`, `stalwart-essai`, `oidc-essai`) tourne sur la même
machine.
