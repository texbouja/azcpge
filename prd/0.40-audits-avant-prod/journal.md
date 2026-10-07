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

**Question → réponse (Sadik).** Que les écrans de `mail.mpstar.ma` ne
s'affichent plus — la réponse et la sécurisation au choix de l'agent.

**Relevé — qui emploie `mail.mpstar.ma`** (journaux nginx, 26 sept. – 3
oct.). Depuis Internet, après le basculement de 0.15 (2 oct., 16 h 13) :
des sondes seules (`/account`, `/.git`, `cgi-bin`). Avant : des
navigateurs venus de `az.mpstar.ma` et le socle lui-même (`172.24.0.3`),
le 2 oct. entre 16 h et 22 h. Depuis la machine (`84.247.132.33`) : le
CLI, la sentinelle, les scripts. L'autoconfiguration est servie
(`/mail/config-v1.1.xml`, `/.well-known/autoconfig/`) ; MTA-STS ne l'est
pas (ni `_mta-sts` en DNS, ni hôte `mta-sts`).

**Préparé, éprouvé, attend Sadik (`root`)** : `/tmp/poser-nginx-mail-0.40.sh`.
Depuis Internet : l'accueil renvoie vers `https://az.mpstar.ma/`, tout le
reste rend `Not Found` en texte brut, sauf ACME et l'autoconfiguration ;
HSTS ; la réponse CORS de Stalwart masquée ; `server_tokens off`. Depuis la
machine : tout passe — le CLI, la sentinelle et `AGENTS.md` restent
justes, et l'admin de secours ne se joint plus que par SSH. Éprouvé dans un
nginx 1.24 jetable (faux Stalwart, un client « Internet », un client
« machine »), puis détruit et recompté. Le script sauvegarde, passe
`nginx -t`, et revient à l'ancien s'il échoue.

**Posé (Sadik), vérifié.** `mail.mpstar.ma` fermé au public le 3 oct. :
d'un conteneur (vu comme Internet), l'accueil → 302 `az.mpstar.ma`,
`/login`, `/account/`, `/admin/`, `/jmap/session`, `/api/schema` → 404,
HSTS posé, `server: nginx` sans version, l'autoconfiguration → 200 ; de la
machine, `/login` et `/jmap/session` → 200.

**Question → réponse (Sadik).** Il garde un accès web au dashboard de
Stalwart. **Le tunnel SOCKS par SSH** fait sortir le navigateur par la
machine, la seule adresse que nginx laisse passer. Ouverture et fermeture
éprouvées sous l'admin de secours (dashboard ouvert : 200 de la machine,
404 d'Internet ; refermé : 404). La procédure de `/opt/secrets`
s'appuyait encore sur `admin@mpstar.ma`, refusé depuis 0.15 : réécrite.

**Contradiction — les identifiants de commit cités avant le 3 oct. ne
résolvent plus.** L'historique de la forge a été réécrit ce jour-là pour en
retirer des détails d'exploitation (documentation et messages seulement ; le
code est identique, 724 commits, 16 étiquettes). Un identifiant cité dans un
plan ou un journal antérieur se retrouve par le titre du commit
(`git log --grep`).

**Question → réponse (Sadik), les points à trancher de la synthèse.**
C3 — la direction ne voit que ce qui est publié aux élèves, jamais les
groupes de professeurs (énoncé formel déjà posé). B4 — oui. D3 — la note se
lit après un geste ; corrigée ensuite, elle ne change pas sans explication
donnée à l'élève. E3 — autant que nécessaire, pas urgent, au besoin une
opération manuelle de la direction. I6 — la licence de Bulwark reste, le
dépôt reste privé pour l'instant. Quotas — le staff n'en a pas ; un
colleur n'est pas un rôle à part : 1 Go, comme un professeur. L'adresse du
SPF est à Sadik.

**Question → réponse (Sadik), le garde-fou de F4.** 1 Go par élève, « et
si cette limite est posée, sois sûr qu'elle sera utilisée » (de la musique
échangée par courrier) : **500 Mo par élève, 1 Go par professeur ou
colleur**, courrier compris ; le staff sans plafond ; le Drive du centre à
40 Go. Posé le 3 oct. sur 231 comptes, d'après le statut du SIS, relu ; la
copie nocturne des rôles ne réécrit que les rôles, les quotas survivent.
**Reste** : aucun code ne pose le plafond d'un compte créé ensuite.

**Question → réponse (Sadik, 4 oct.), les clôtures.** La copie hors de la
machine (H2) se fera avec la nouvelle infrastructure, pas avant : la
synthèse le dit, et les chantiers tirés de l'audit se ferment sur ce qui
est réalisable aujourd'hui. Le dilemme est assumé — 0.40 prépare la
migration qui portera H2.

## 7 oct. 2026

**Question → réponse (Sadik), le huitième de l'ordre** (le code et le
site : A1-A6, G3). Différé : le code a changé en profondeur depuis le
relevé, et d'autres implémentations viennent. L'axe A se **relève de
nouveau** une fois ces changements stabilisés, avant d'en tirer un
chantier ; le relevé du 3 oct. n'en est plus la source. Entre-temps, A4 a
perdu une part de son objet : les scripts `rappeler-*` sont partis avec
les rappels par courrier (0.29.2).
