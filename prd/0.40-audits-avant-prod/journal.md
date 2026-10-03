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

**Question → réponse (Sadik), les quatre points du plan § 7.** Une faille
se déclare et se règle aussitôt, de concert. Le quota compte ce qui entre
par l'application hors courrier, Files compris ; la cible des staff et des
colleurs n'est pas dite. Les outils extérieurs sont au choix de l'agent.
`/opt/mpstar` et `/opt/cpge` sont supprimés : aucune trace d'eux ne doit
vivre, ni dans le projet ni sur la machine.

**Contradiction — des restes de `/opt/mpstar` et `/opt/cpge`** (relevé du
3 oct., lecture seule). Sur la machine : la crontab de `deploy` lance
chaque nuit `/usr/local/sbin/mpstar-backup-cron.sh`, qui n'existe plus ;
le compte système `mpstar-backup` (uid 1002) et `/home/mpstar-backup`
demeurent (`/etc/passwd`, `group`, `subuid`, `subgid`). Dans le dépôt :
18 fichiers citent ces chemins — `scripts/reprendre-cpge.mjs` et
`reprendre-temps.mjs` lisent un dump de `/opt/cpge/.build/`, deux
commentaires de code (`lib/sis/recurrence.ts`, migration `0007`), le
reste dans `prd/` et `docs/etude-0.10/`. Rien dans `/etc/nginx`, ni
`systemd`, ni Docker. Le détail ira au relevé, axe I.

## 3 oct. 2026 — lot 1, l'inventaire

**Contradiction — un fichier hors de la liste de `prd/README.md`.**
L'inventaire (157 routes, les portes d'entrée, l'environnement lu, les
hôtes appelés) est la matière des lots 2 à 11 : trop long pour le plan, ce
n'est pas un constat pour le relevé. Il vit dans `inventaire.md`, à côté.

**Relevé, pour les lots qui suivent.** 39 routes sans garde reconnue par
motif (`à lire`) — dont `/jmap`, `lms/cohortes`, `wopi`, `relai`, `settings`
et la famille `auth/*`. Deux sorties de données non annoncées par le plan :
`/api/favicon` interroge `icons.duckduckgo.com` avec le domaine d'un
correspondant, et `/api/translate` envoie le texte d'un courrier à MyMemory
(axe E). `BUILD_ARGS` est dans `azcpge.env` sans que le code le lise.

**Question → réponse (Sadik), B1 et C1 du relevé.**
B1 — garder une seconde porte d'administration **de Stalwart**, hors du
socle (autrefois `mail.mpstar.ma`) ; elle doit respecter les normes de
sécurité. Que le mot de passe vive en clair dans les secrets du VPS est
hors champ : il ira dans un coffre, puis sera effacé du serveur.
C1 — `sisadmin` n'est pas l'administration : c'est le **garant de
l'intégrité de la plateforme**. Il voit tout ce que voit le `superStaff`,
édite tout ce qu'il édite, et écrit là où sa tâche le demande ; il est le
seul à ouvrir le tableau de bord de Bulwark (un module du rail qu'il est
seul à voir). Il ne voit pas les publications des groupes de professeurs,
qui restent confidentielles. `FOUNDATIONS`, décision 8, ne le dit pas
encore.

## 3 oct. 2026 — B2, l'administration de Stalwart sous TOTP

**Question → réponse (Sadik).** Un seul compte d'administration de
Stalwart, sous TOTP (Google Authenticator), hors du socle.

**Chemin écarté — un compte natif de Stalwart sous TOTP**, éprouvé sur
`stalwart-essai` (même version, même annuaire global OIDC que la
production), puis défait :
- Stalwart 0.16.24 ne connaît que trois annuaires externes (LDAP, SQL,
  OIDC) ; l'annuaire interne est le défaut, sans objet qu'on désigne.
- Avec l'OIDC global (`Authentication.directoryId`), un compte de tout
  domaine est « dans un annuaire externe » : *Cannot set credentials for
  accounts in an external directory* — ni mot de passe, ni TOTP
  (`AccountPassword.otpAuth`).
- L'OIDC déplacé du réglage global vers le seul domaine (`Domain
  .directoryId`), puis `ReloadSettings` : un compte d'un autre domaine
  reçoit un mot de passe et entre (200) — **mais tous les jetons OIDC du
  socle sont refusés (401)** ; la connexion d'un compte de l'essai échoue.
  L'OIDC remis au global, elle repasse (200).
- Nettoyé : comptes, domaine `secours.test` et ses deux clés DKIM,
  identité d'essai ; recompté. L'essai est à son état d'origine.

**Ce qui reste, de la documentation de la version posée** : l'admin de
secours (la porte de secours) contourne l'annuaire, sans facteur
second ; la documentation le donne pour une porte de dépannage, à retirer
de l'environnement après usage.
