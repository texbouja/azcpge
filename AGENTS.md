# Conventions de travail — azcpge

`FOUNDATIONS.md` porte les arbitrages. Le toucher est une décision, pas une
saisie. Les chantiers se mènent dans `prd/` — voir `prd/README.md`, qui décrit
la numérotation et le contenu d'un dossier.

## La règle de relecture

**Toute définition qui s'écrit « A n'est pas B » est suspecte.** Elle décrit
d'ordinaire une contrainte héritée d'un modèle qu'il fallait contourner. Ici,
les choses se nomment par ce qu'elles **sont**.

## Le vocabulaire, avant la technique

- **socle** : le webmail forké (azcpge) et ce que nous y posons — l'entrée,
  l'identification, les routes d'hôte. **Depuis 0.15, le socle atteste** :
  comptes, mots de passe, TOTP, clés d'accès et **rôles** vivent dans Better
  Auth (schéma `identite` de la base SIS) ; il est le fournisseur OIDC de
  Stalwart et d'Overleaf. **Stalwart** reste le serveur de courrier et la
  source de vérité sur le temps ; il porte une copie des rôles que le socle
  seul écrit.
- **sis** et **lms** : les modules maison, posés dans le socle comme les
  modules courrier, calendrier, contacts, files. Ils ne réapparaissent jamais
  comme sous-domaines.
- **séance** et **colle** : la colle **est** une séance, d'un genre à part —
  un colleur et un lieu fixes, des élèves qui changent de semaine en semaine
  (un groupe de colle, par rotation). Le colloscope la tient à part de
  l'emploi du temps pour cette raison : c'est une différence de mise en
  œuvre, pas de sens.
- **classe** et **cohorte** : la classe est l'inscription de la rentrée,
  sans activité, avec ses droits d'annuaire. La cohorte est un ensemble
  d'élèves **attaché à une activité** — une nature (colle, simulation, TP,
  soutien…), des animateurs, une période de vie, des droits. Elle n'existe
  pas dans Stalwart. Ce que Moodle et Canvas nomment *groupe* ; le mot
  *groupe* est ici celui de Stalwart. Les groupes d'une partition (les dix
  groupes de colle d'une classe) forment une **série**. La **catégorie**
  classe les publications, jamais une cohorte.

## Données et présentation

Une colonne de contenu stocke ce que l'auteur a écrit, et rien d'autre : ni
balisage de présentation, ni chaîne traduite, ni valeur recopiée d'une autre
ligne. Le signe que ça a mal tourné : un formulaire d'édition qui affiche du
balisage brut, parce que le balisage *est* devenu le contenu.

## Heures

Les heures de séance se stockent en **heure murale** — timestamp sans fuseau,
jamais un instant. **Aucun code ne porte de fuseau, et aucun code n'en
emprunte** : ni nom de zone dans une source, ni `new Date().getDate()`,
`toLocaleString()` sans zone, ni lecture de `TZ`. Le fuseau est une propriété
**du centre**, déclarée dans sa configuration, et les fonctions d'horloge le
prennent **en argument** — pour qu'aucune ne puisse se rabattre en silence sur
celui de la machine. Un instant (trace, notification, remise) n'a d'heure que
si l'on dit où.

## Migrations et bascules

Étape nommée, verrou d'avis, sauvegarde d'abord. Jamais de migration
destructive dans le même passage qu'un déploiement : on déploie le code qui
tolère les deux formes, puis on migre. Même règle pour le passage d'une
méthode d'identification à une autre : basculement, pas coexistence.

## Les opérations longues vont dans un tmux détaché

**Toute opération qui dure plus d'une minute se lance dans une session tmux
détachée**, jamais dans le terminal courant : construction d'image,
`docker pull`, import, migration, compilation. Une coupure de réseau tue le
terminal, et avec lui tout ce qu'il tenait.

```sh
tmux new-session -d -s bascule 'scripts/bascule.sh 2>&1 | tee /tmp/bascule.log'
tmux ls                       # ce qui tourne
tmux capture-pane -pt bascule # où ça en est, sans s'y attacher
```

## Node, par nvm seulement

La version de Node du projet est dans **`.nvmrc`** (`24`, la majeure de
l'image du `Dockerfile`) ; `ubuntu` et `deploy` la tiennent par **nvm**, et
la machine n'a **aucun Node système** (retiré le 12 oct. 2026). Une unité
systemd ne charge pas nvm (`.bashrc` s'arrête hors d'un shell interactif) :
une tâche qui a besoin de Node passe par `nvm-exec`, depuis le dépôt, qui
prend alors le `.nvmrc` —

```ini
WorkingDirectory=/opt/azcpge
ExecStart=%h/.nvm/nvm-exec node scripts/une-tache.mjs
```

— jamais un chemin versionné (`~/.nvm/versions/node/v24…`), qu'une mise à
jour casserait. Changer de Node, c'est changer `.nvmrc` et l'image ensemble.

## Responsive

Tout composant est vérifié sur un téléphone avant d'être dit livré. Ce n'est
pas une étape de recette, c'est une condition de livraison.

## La mesure de lecture

Un texte qu'on lit — un document, un article, une annonce, une planche, un
message — **ne dépasse pas 72 caractères par ligne** (Sadik, 13 oct. 2026),
partout dans la plateforme. Les rendus communs la portent déjà : `.md-rendu`
(visionneuse, `PlancheHtml`) et `TexteDeMessage`. Un nouvel écran qui
montre de la prose passe par eux, ou se l'applique (`max-w-[72ch]`) ; seule
une diapositive y échappe.

## L'écran ne commente pas ce qu'il fait

Le SIS est une application de gestion au quotidien, au sens des applications
de bureau d'autrefois. **Une fonction acquise n'a plus besoin d'explication**,
et l'utilisateur la tient après deux usages — mais la phrase, elle, reste à
l'écran tous les jours.

**Seule l'action préside** : des menus, des intitulés, des boutons. Ce qui
explique passe derrière un `title` — succinct, une ligne, pas une phrase qui
raconte. Ce qui informe sans expliquer (un délai, des bornes de période, un
compte) est une **donnée** : il se montre comme telle, court et à sa place,
jamais en prose.

Et **le style narratif est proscrit**. « Un élève parti depuis ce matin se
repère ici », « Rien n'attend de décision » : c'est le ton d'un modèle qui
commente son propre travail, pas celui d'un outil. L'UX de référence est
celle des écrans Bulwark — le modèle d'origine, qui n'explique rien et se
laisse utiliser.

Valable partout, pas seulement sur les écrans neufs.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/fr/v1.0.0/), en
français. Le corps dit **pourquoi**, pas quoi — le diff dit déjà quoi.

**Un commit par étape** — une étape est la plus petite chose qui se montre, et
un commit ne mêle jamais deux lots.

Un commit de chantier se termine par un bloc de lignes de fin, **un paragraphe
à lui** : une ligne vide avant, aucune ligne vide dedans. Git ne lit comme
lignes de fin que le *dernier* paragraphe du message — une ligne vide au milieu
du bloc le rejette en entier.

```
Chantier: <numéro>
Lot: <n> — <nom du lot>
Reste: <ce qui manque, ou `rien`>
Co-Authored-By: <le modèle qui a exécuté>
```

`Reste:` est le seul champ qui parle au futur, et c'est celui qu'on lit en
reprenant. Il porte `rien` **quand le lot est clos** — jamais autre chose,
jamais vide, et jamais par anticipation. À vérifier d'un coup :

```sh
git log -1 --format=%B | git interpret-trailers --parse
```

**La signature se relit comme le titre.** `Co-Authored-By` porte le nom du
modèle **qui a exécuté**, jamais une signature recopiée d'un commit antérieur.

## Le journal du chantier

Chaque chantier tient un `journal.md` à côté de son plan, en **ajout seul**,
daté. Il se maintient à chaque session — pas à la fin. Il porte ce qu'un
commit ne peut pas porter, et **jamais l'avancement**, qui est dans
`git log`. Trois sortes d'entrées, et rien d'autre :

1. une **Question** posée à Sadik, et sa réponse quand elle vient ;
2. une **Contradiction** entre le plan et l'état réel du dépôt ou des machines ;
3. un **chemin écarté**, et ce qui l'a fait abandonner.

Un chemin abandonné sans trace se réessaye — c'est tout ce que le journal
protège.

## Versions et documentation à consulter

Les versions des briques extérieures sont des contraintes : la documentation
d'une autre version induit en erreur. Se consulter que la doc de la version
posée.

- **Stalwart v0.16.24** (`stalwartlabs/stalwart:v0.16.24`, conteneur `stalwart`, monté le 1ᵉʳ oct. 2026 — 0.04.3).
  Depuis v0.16 l'administration ne passe **plus** par le REST `/api/admin/*`
  (404) : elle est servie en JMAP (capabilité `urn:stalwart:jmap`, porte
  `/jmap`) et par le CLI officiel `stalwart-cli` (v1.0.12, binaire autonome
  dans `/opt/mail/bin/stalwart-cli-x86_64-unknown-linux-gnu/`).

  **Depuis 0.15 (2 oct. 2026), Stalwart a pour annuaire l'OIDC du socle** :
  aucun compte n'y entre plus par mot de passe — `admin@mpstar.ma` compris
  (401) — sauf une **porte de secours**, et les **mots de passe
  d'application** (IMAP, SMTP), qui n'administrent rien. Le CLI s'emploie
  depuis la machine seule ; comment l'authentifier est dans le `LISEZMOI` du
  coffre, jamais dans le dépôt :

  ```sh
  stalwart-cli get Account <id> --fields name,description
  stalwart-cli delete Account --ids a,b,c               # virgules, pas espaces
  ```

  **Ne jamais écrire les rôles d'un compte dans Stalwart** : le socle les
  tient (`scripts/identite-roles.ts poser`) et en réécrit la copie chaque
  nuit. Stalwart est derrière nginx (`mail.mpstar.ma`, `X-Forwarded-For`
  écrasé) et croit l'en-tête (`useXForwarded`) ; son certificat se renouvelle
  par HTTP-01.

  Les objets se lisent/posent avec
  `get/query/create/update/delete`, et `describe <Objet>` fait autorité sur la
  version posée — avant tout essai. **Le dashboard (`/admin`, `/account`) est
  normalement FERMÉ** et rend 404 : ce n'est pas une panne. Il s'ouvre et se
  referme par le CLI, procédure au coffre — **depuis 0.40, `mail.mpstar.ma`
  ne répond qu'à la machine** —
  `enabled` seul ne fait rien, c'est l'action `UpdateApps` qui l'applique. Le
  fermer ne retire aucune capacité : l'administration **est** du JMAP, et qui
  détient les permissions `sys*` les exerce sans lui. Les mots de passe et le TOTP des comptes **vivent dans le socle** (Better
  Auth) depuis 0.15 : un compte se pose par `scripts/identite-poser-compte.ts`
  ou, pour de vrai, par l'invitation du SIS ; le TOTP se règle dans
  *Paramètres › Sécurité*.
- **Umami 3.4.0** (`ghcr.io/umami-software/umami:3.4.0`, épinglé par
  empreinte ; conteneurs `audimat` et `audimat-db`, 0.80). L'audimat : sans
  adresse, sur un réseau `internal` ; le socle seul lui parle, par
  `/api/send` et par une clé d'API. Son tableau de bord ne s'ouvre à
  personne ; l'écran Audimat du SIS le remplace.
- **Bulwark / socle = fork amont v1.9.2** (version du `package.json`). L'image
  historique de pim.mpstar.ma était `ghcr.io/bulwarkmail/webmail:latest` ; le
  socle azcpge se construit depuis le `Dockerfile` de ce dépôt.

## Construction et déploiement Docker

**Dev** = ce dépôt (`/opt/azcpge`). **En ligne** = le conteneur `azcpge`,
servi par `az.mpstar.ma` derrière nginx, qui parle à l'instance Stalwart.

**La règle d'or : un changement dev arrive en ligne par UNE commande,
`scripts/bascule.sh`.** Si un changement dev est pénible à répercuter en
ligne, les tests sur application s'arrêtent — et on en aura besoin. Donc :
pas de registry, pas de CI bloquante, tout est une machine et une commande.
Le pipeline est décrit dans le script ; sa forme :

1. **gates locales** : `npm run typecheck && npm run lint` ;
2. **build** de l'image depuis le `Dockerfile` du dépôt (`npm ci`, `next
   build`, runtime standalone) ; l'image courante devient `azcpge:prev` ;
3. **bascule** : `docker compose -f docker-compose.deploy.yml up -d` ;
4. **santé** : healthcheck du conteneur puis `curl` sur `/api/health` ;
5. en cas d'échec : **rollback** en une commande (`scripts/bascule.sh
   rollback` revient sur `azcpge:prev`).

**Ce qui ne bouge jamais pendant une bascule :** les données, qui vivent dans
des volumes nommés (`azcpge-settings`, `azcpge-admin`, `azcpge-admin-state`,
`azcpge-telemetry`), et la base PostgreSQL. **Les sauvegardes de la base
vivent dans le volume nommé `sis-sauvegardes`**, jamais dans l'arbre de
travail : `scripts/sauvegarder-sis.sh` (sous `deploy`) les prend, et
`migrer-sis.mjs` l'appelle ; posées sous `.build/`, elles entraient dans le
cache de chaque construction (incident du 28 sept.). **La sauvegarde de la
nuit** (0.10.3) prend, à 2 h 30, la base, Stalwart (arrêté moins d'une
minute), Overleaf et les réglages du socle dans le volume nommé
`sauvegardes-nuit`, un dossier par nuit, les trois dernières seulement
(`scripts/sauvegarder-la-nuit.sh`) ; **chaque nuit part chiffrée hors de
la machine** (0.10.7), dans le stockage d'objets, qui tient la garde
longue — sept nuits, huit semaines, un an (`scripts/copier-hors-machine.sh`) ;
un échec sonne sur le téléphone.
Le 1ᵉʳ de chaque mois, la dernière nuit est **restaurée à part, sans réseau,
et comparée** à ce qu'elle a noté d'elle-même (`scripts/eprouver-la-restauration.sh`). **La garde du
stockage ne conserve que les images et le cache de construction des
dernières 24 heures** (Sadik, 1ᵉʳ oct.) : `scripts/purger-docker.sh`, après
chaque bascule et au ménage du disque. Une image qu'un conteneur emploie ne
s'efface jamais ; l'image de compilation d'Overleaf, lancée à la demande,
est protégée (`IMAGES_PROTEGEES`). `azcpge:prev` vit donc 24 heures : le
retour arrière d'une bascule se fait dans ce délai. **Jamais
`docker volume prune` ni `system prune --volumes`** : aucun conteneur en
marche ne monte `sis-sauvegardes` ni `sauvegardes-nuit`, Docker les compte
récupérables et les effacerait. Le disque se surveille par `scripts/veiller-sur-le-disque.sh`
(alerte ntfy à 75 %, ménage sûr à 85 %) ; le ménage à la main, par
`scripts/menage-disque.sh`.
**Les secrets d'azcpge vivent tous dans `/opt/secrets`**, hors
dépôt *et hors de l'arbre de travail* — et **ce dossier lui est réservé** :
les projets voisins gardent les leurs chez eux et disparaîtront avec eux — un secret posé à côté du code finit
par être copié avec lui : dans une image, une sauvegarde, un `git add -A`
distrait. **La carte du coffre — ses fichiers, ses entrées, ses comptes, ses
procédures — vit dans son `LISEZMOI`, sur la machine, et nulle part dans le
dépôt** : ni ici, ni dans un plan, un journal, un relevé ou un message de
commit (Sadik, 3 oct. 2026 : ce serait l'inventaire de ce qu'il y a à voler).
Le dépôt dit une fonction (« un mot de passe partagé »), jamais où il vit.

L'environnement du socle est **injecté entier dans le conteneur** : il ne
porte que ce que le code lit. Avant d'y ajouter une variable, la question
est donc : **le code la lit-il ?** Un mot de passe ne garde que sa version
courante : une version périmée n'ouvre rien et ne protège personne.

On ne bascule jamais en même
temps une migration de base et un déploiement. Un build long se lance en tmux
(règle des opérations longues).

## L'utilisateur deploy

La construction et le déploiement Docker passent par **`deploy`**, membre du
groupe `docker`. **`ubuntu` n'en fait pas partie** : toute commande `docker` —
`ps`, `logs`, `exec`, `inspect`, build, compose — se conduit par
`sudo -u deploy -- docker …`, jamais en direct, et **aucune tâche ne passe par
un `sudo` vers `root`** : ni installation (`deb`, `pip`, `apt`,
npm global), ni pose système (nginx, certificats, groupes, droits de fichiers),
ni reprise des fichiers d'un dépôt. Ce qui exige `root` se demande à Sadik, qui
l'exécute ; l'agent prépare les commandes exactes et le contenu.

**L'exception se nomme et se referme.** Sadik peut ouvrir `sudo` sans mot de
passe **pour une pose système désignée** — une seule, dite par son chantier et
son lot. Elle vaut alors pour ce qu'elle nomme, et rien d'autre : le
développement applicatif n'en relève jamais, où `root` n'apporte aucune
capacité et n'ajoute que du risque. **Le retour au dev referme l'exception**,
sans qu'il soit besoin de le redire. Une exception ouverte se lit dans le plan
du lot, jamais ici : ce paragraphe dit comment on ouvre, le plan dit ce qui
est ouvert.

*Ouverte le 23 sept. 2026 pour le chantier 0.05, lot 5 — § 9.6 de son plan.*

La bascule se conduit sous `deploy`, tmux détaché compris :

```sh
sudo -u deploy -- bash -lc 'tmux new-session -d -s bascule "scripts/bascule.sh 2>&1 | tee /tmp/bascule.log"'
tmux capture-pane -pt bascule   # où ça en est
```