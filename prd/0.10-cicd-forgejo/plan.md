# 0.10 — cicd-forgejo : plan d'exécution

## Position

Le socle (`0.00`) est en ligne, `0.01` a porté math et polices. Ce chantier
pose une **politique CI/CD qui tourne en local, sur Forgejo** — déjà installé
dans le système (`/usr/bin/forgejo`, paquet `forgejo` 15.0.2-1+noble). Forgejo
devient la forge de l'équipe : le dépôt du socle trouve là une copie de
confiance, et le runner local y exécute les gates. **Ce chantier ne change
rien au chemin de déploiement : la bascule reste `scripts/bascule.sh`**, une
commande, déclenchée par un humain (AGENTS.md → « La règle d'or »).

## Objectif

1. **Forge locale** : Forgejo écoute en local (`127.0.0.1`), SQLite, sans
   inscription publique — la machine unique, sans jamais exposer un service
   réseau supplémentaire.
2. **Runner local** : `forgejo-runner` tourne sur la même machine, exécute les
   jobs **en local brut** (pas de conteneur d'image à construire ni à tirer du
   réseau) — gates déjà utilisées par la bascule.
3. **Workflows de gates** : à chaque push/PR, `typecheck`, `lint`,
   `test:translations`, vitest tournent sur Forgejo — les mêmes gates que
   celles du preflight de la bascule. Visible, tracé, sans bloquer qui que ce
   soit.
4. **Politique documentée** : la section CI/CD de AGENTS.md dit ce qui passe
   par la forge et ce qui n'y passera jamais (la bascule, ses secrets, `azcpge.env`).

## Décisions actées

### Forgejo est un outil de dev, pas un service front

Il écoute sur `127.0.0.1:3100`, accessible depuis cette machine (et via un
tunnel SSH au besoin). Pas de vhost nginx, pas de certificat, pas de port
ouvert — la politique « tourne en local » se prend au pied de la lettre. Le
port 3100 est libre (3000 est réservé au socle dev, 3095 au conteneur,
3010/3020 à next).

### SQLite

Forgejo mono-machine, état de forge de dev : SQLite (compilé dans le binaire),
pas de serveur de base à maintenir. La PostgreSQL du socle est un serveur
d'application, pas l'état d'une forge.

### Runner en exécution locale brute, sous `deploy`

Les gates (npm, node 24, git) existent déjà sur l'hôte ; la bascule passe par
docker, dont `deploy` est membre. Le runner exécute donc les jobs directement
(labels self-hosted), sans image à construire, sous `deploy` — posé comme
service systemd (`forgejo-runner.service`, `User=deploy`) par Sadik.

Conséquence assumée : un workflow contrôlé par le dépôt s'exécute comme
`deploy`. C'est la confiance déjà accordée au flux dev ; la politique de
dépôt la borne (voir « Sécurité »).

### La règle d'or ne bouge pas

- La bascule reste **une commande** exécutée par un humain en tmux détaché,
  sauvegarde d'abord. Forgejo ne déclenche **jamais** une bascule
  automatiquement sur un push.
- Les secrets (`azcpge.env`, `SESSION_SECRET`, …) ne quittent pas le dépôt —
  les workflows n'y ont pas accès, les steps ne lisent que le dépôt cloné.
- La CI fait les gates ; elle ne remplace ni le preflight ni le build de la
  bascule. Éventuel workflow CD : `workflow_dispatch` **manuel** (tranché au
  lot 3, voir Question en journal) qui réutiliserait `scripts/bascule.sh` tel
  quel — jamais un chemin parallèle.

### Le dépôt Forgejo est une copie de confiance, pas un nouvel origin

On ajoute un remote `forgejo` au dépôt existant ; `origin` (le fork amont
Bulwark sur github) reste inchangé, source de la mise à jour amont. Le projet
Forgejo `azcpge` est **privé**.

### Sécurité

Runner auto-hébergé = code d'un dépôt exécuté avec les droits de `deploy`.
Bornes : dépôt privé, `DISABLE_REGISTRATION=true`, branches `main` protégées
(pas de push direct en dehors de l'équipe, pas de forks publics, workflows
mergés par PR), secrets jamais dans les workflows. Même confiance que le flux
actuel, explicitement documentée.

## Portée

Fait | Pas fait (Reste)
--- | ---
Forge locale 127.0.0.1:3100, SQLite, service systemd activé | Exposition publique (vhost nginx `git.*.mpstar.ma`, certificat) — plus tard si l'équipe veut l'UI partout
Runner local self-hosted sous `deploy`, service systemd | Runners partagés / auto-scale / images d'exécution tirées du réseau
Dépôt `azcpge` privé dans Forgejo, remote `forgejo`, push de `main` | Faire de Forgejo le fork amont ; rejets de `origin` github
Workflow `gates.yml` (typecheck, lint, translations, vitest) sur push/PR | CI bloquante (merge gate) ; CD automatique au push — jamais
Documentation CI/CD dans AGENTS.md | workflows CD au-delà du `workflow_dispatch` exprès
Recette : push → gates vertes, flux dev inchangé | —

## Rôles

| Acteur | Ce qu'il exécute |
| --- | --- |
| agent | contenu de `/opt/azcpge` : app.ini, unité runner, workflows, AGENTS.md, remote, commits |
| `deploy` | le runner (en tant que `User=deploy` du service) ; la bascule reste `scripts/bascule.sh` |
| Sadik (root) | pose de `/etc/forgejo/app.ini`, `systemctl enable --now forgejo`, `apt install forgejo-runner`, unité `forgejo-runner.service`, création du compte admin (CLI `forgejo admin`) |

## Inconnues au lancement

- **Compatibilité runner ↔ serveur** : `forgejo-runner` apt candidat est
  13.1.0-1~noble pour un serveur 15.0.2. Vérifier contre la doc de la version
  posée quelle version du runner apparier, et l'obtenir (apt ou binaire de
  `code.forgejo.org`) avant le lot 2.
- **Qui crée les comptes** (admin Sadik, utilisateur de build éventuel) et par
  quelle voie (CLI en lot 1 vs UI web une fois la forge up).
- **Protection de branche** : via l'UI (unicode non applicable) — détails au
  lot 3.

## Lots

### 1 — Forge posée (Sadik intercale ; contenu préparé par l'agent)
- `app.ini` préparé : `APP_NAME=azcpge forge`, `RUN_MODE=prod`,
  `ROOT_URL=http://127.0.0.1:3100/`, `HTTP_ADDR=127.0.0.1`, `HTTP_PORT=3100`,
  `DB_TYPE=sqlite3`, `DB_PATH=/var/lib/forgejo/data/forgejo.db`,
  `DISABLE_REGISTRATION=true`, `REQUIRE_SIGNIN_VIEW=true`, section
  `[actions] ENABLED=true`, `DEFAULT_PRIVATE=private`.
- Sadik pose `/etc/forgejo/app.ini` (propriétaire root:git) puis
  `systemctl enable --now forgejo`.
- Compte admin : `forgejo admin user create --admin --username sadik …`
  (CLI, en `sudo -u git` ou via le premier utilisateur de l'écran d'install —
  à trancher avec Sadik).
- Vérif agent : `curl http://127.0.0.1:3100/api/v1/version`.

### 2 — Runner local (Sadik installe ; agent prépare l'unité)
- Résolution de compatibilité (Inconnues) puis `apt install forgejo-runner`.
- Token de registration depuis l'UI Forgejo (Sadik) ; `forgejo-runner
  register --instance http://127.0.0.1:3100 --name azcpge-runner --token …`
  exécuté **en tant que `deploy`** (labels self-hosted = exécution locale).
- Unité systemd `forgejo-runner.service` (`User=deploy`, `WorkingDirectory=/opt/azcpge`,
  `ExecStart=/usr/bin/forgejo-runner daemon`) posée par Sadik, `enable --now`.
- Vérif : runners listés dans l'UI, job de smoke (`echo` + un commit tôt).

### 3 — Le dépôt et les workflows (agent)
- Projet privé `azcpge` créé dans Forgejo (API localhost).
- `git remote add forgejo http://127.0.0.1:3100/sadik/azcpge.git` puis
  `git push forgejo main`.
- `.forgejo/workflows/gates.yml` : sur `push` et `pull_request` vers `main`,
  jobs self-hosted : `npm ci` → `typecheck` → `lint` → `test:translations` →
  `vitest` (commandes exactes de AGENTS.md). Refaire `npm ci` (pas de cache
  d'étage partagé au départ).
- Protection de branche `main` + inscription fermée, via l'UI.
- **À trancher (Question)** : un workflow `bascule.yml` en
  `workflow_dispatch` (manuel) qui réexécute `scripts/bascule.sh` tel quel —
  proposé **plus tard**, hors du chemin de bascule du lot 1-2 ; par défaut :
  non posé dans ce chantier.

### 4 — Politique documentée (agent)
- AGENTS.md → section « CI/CD locale (Forgejo) » : où tournent les gates, ce
  qui ne passe **jamais** par la forge (bascule, secrets, `azcpge.env`), la
  confiance accordée au runner, les commandes.
- Journal : Questions, arbitrages, chemins écartés.
- Plan : section État mise à jour.

### 5 — Recette
- Pousser un commit bénin → gates Forgejo vertes (`git log` echo sur le runner).
- Vérifier que le flux dev est intact : `scripts/bascule.sh preflight` passe,
  aucune étape bloquée par la forge, l'UI Forgejo répond en local.
- Commits par étape (Chantier: 0.10), gates finales vertes.

## Livraison

Chantier livré quand : Forgejo répond en `127.0.0.1:3100`, le runner local
exécute les gates, un commit poussé affiche des gates vertes, la politique est
documentée dans AGENTS.md, et la bascule est **strictement inchangée**.
Pas de bascule de socle dans ce chantier (aucun impact applicatif).

## État

- [ ] plan lu
- [ ] lot 1 (forge posée)
- [ ] lot 2 (runner local)
- [ ] lot 3 (dépôt + workflows)
- [ ] lot 4 (politique documentée)
- [ ] lot 5 (recette)