# 0.02 — socle-sis : plan

Le remplaçant de cpgesis, première pierre : **l'annuaire vivant et ses
droits**. Ce chantier retourne l'hypothèse erronée de l'ancien dépôt — « les
rôles vivent dans cpgesis, pas dans Stalwart » (`/opt/cpge/FOUNDATIONS.md`
§ 07) — et pose ce que `FOUNDATIONS.md` d'azcpge acte depuis : **Stalwart
détient les rôles**, les capacités s'y accordent, la base SIS porte le métier.

## 1. Ce qui a changé — le revirement

L'ancien plan 0.02 (retiré, jamais committé) partait de « Stalwart ne sait pas
faire de RBAC ». La vérification documentaire de ce chantier établit le
contraire (détail en `permissions-stalwart.md`, annexe) :

- rôles hiérarchiques (`Role` : `roleIds`, `enabledPermissions`,
  `disabledPermissions` — le refus gagne toujours) ;
- 221 permissions de base + 117 catégories `sys*` générées par objet ;
- **aucun type de compte administrateur** : les capacités d'administration
  sont des permissions sur des comptes ordinaires (`/docs/auth/authorization/administrator`) ;
- l'objet `Account` ne porte **aucun champ extensible** — les attributs métier
  ne peuvent pas vivre dans l'annuaire.

## 2. Ce qu'on fait, ce qu'on ne fait pas

**On fait** — l'annuaire vivant et ses droits :

1. les **rôles Stalwart maison** (`eleve`, `tutor`, `staff`, `superStaff`,
   `admin`), posés sur l'instance, portant les noms des rôles du SIS — et
   l'**amputation du natif `user`**, l'étalon : l'écriture temporelle et
   POP3 en sont retirées. Le portage des rôles **n'est pas cosmétique** :
   c'est lui qui fait de SIS un **client JMAP privilégié du contenu
   Stalwart**, au même titre et suivant les patterns de Bulwark — et ça
   simplifie la logique cpgesis (§ 3). L'emploi du temps est **inaltérable
   aux élèves et professeurs** : ils consultent, dans SIS comme dans
   leurs calendriers Bulwark personnels ; les événements poussés ne se
   révoquent que par leurs créateurs — `staff`, `superStaff`, `sisadmin`
   (§ 4) ;
2. la **base SIS PostgreSQL** (conteneur propre, hors bascule du socle) :
   personnes, classes, inscriptions, affectations, attributs métier, RBAC
   d'écran, traces, paramètres (fuseau du centre) ;
3. le **module `sis`** dans le socle : route d'hôte, rail, squelette, et la
   lecture des rôles depuis la session — **au code visuel de Bulwark**
   (§ 4bis), c'est-à-dire une barre latérale, pas une barre de menu ;
4. l'**écran des Inscriptions** : créer/inscrire une personne, porter ses
   attributs, et **pousser dans l'annuaire par JMAP** — dans le geste, au nom
   de qui l'exécute — les champs natifs qui ont un sens (`description`,
   `aliases`, `memberGroupIds` = classe, `roles`) ;
5. l'**import CSV** de la rentrée et la **reprise du non-temporel cpgesis**
   (229 personnes, 194 inscriptions, 9 classes, 69 affectations), avec la
   bascule des rôles des ~245 comptes hérités ;
6. la **séparation de l'administration** : `admin@mpstar.ma` reste le
   compte natif Stalwart (rôle Admin built-in conservé — la main machine
   du serveur de courrier) et **le seul à accéder au dashboard Stalwart**,
   sur `mail.mpstar.ma` — rien n'y mène depuis `az.mpstar.ma`. Il est
   **hors du circuit de l'applicatif** (confirmé le 18 sept.) : il
   n'administre pas le socle, n'ouvre pas son tableau de bord, et ne porte
   aucun rôle maison — pas même pour rendre service. L'admin
   **applicatif** est un compte ordinaire nouveau, `sisadmin@mpstar.ma`,
   porteur du rôle maison `admin` : **tous les droits sur l'applicatif**,
   même ceux déniés à `superStaff` — des permissions Stalwart plus
   étendues que celles de tous les autres utilisateurs (arbitrage Sadik du
   17 sept. : SIS est le nouveau venu, l'applicatif a son admin).

**On ne fait pas** — et pourquoi :

- **migrer l'annuaire vers PostgreSQL** — rejeté par Sadik (draft, « point
  rejeté ») ; l'annuaire reste interne (RocksDB) ;
- **des attributs personnalisés dans Stalwart** — l'objet n'en porte pas
  (constat § 1) ; les attributs métier vivent en base SIS, « utilisés
  seulement par SIS » (arbitrage Sadik du 17 sept.) ;
- **les écrans métier** (EDT, agenda, appel, devoirs/notes, appréciations,
  conseil, notifications, calendriers partagés) — chantier **0.03**, annoncé
  en § 8 ; le temporel cpgesis (3 567 séances, 133 règles, 3 périodes) reste
  au dump en attendant ;
- **le LMS, le colloscope, les bulletins Typst** — hors périmètre, descendance
  au-delà de 0.03 ;
- **un compte de service, un compte d'administration unique, un minuteur** —
  interdits FOUNDATIONS ; toute poussée vers Stalwart est un geste explicite
  de son auteur, avec ses propres credentials ;
- **une table d'utilisateurs dans l'application** — Stalwart est seule
  autorité des comptes ; la base SIS porte des *personnes* (le métier), liées
  aux comptes par l'adresse du centre.

## 3. L'architecture des données

Trois dépôts, jamais confondus :

| Dépôt | Porte | Ne porte jamais |
| --- | --- | --- |
| **Stalwart** (annuaire interne, RocksDB) | comptes, credentials (mot de passe, TOTP), rôles et leurs permissions, groupes (les classes), aliases, `description` (nom d'affichage) | le métier scolaire, les attributs métier, le fuseau du centre |
| **Base SIS** (PostgreSQL, conteneur propre) | personnes, classes, inscriptions, affectations, attributs métier, RBAC d'écran, ACL/portée métier, **l'intention** (l'état que la scolarité veut voir — le temporel prévu, poussé par geste), traces (ajout seul), paramètres (fuseau) | des comptes, des mots de passe, un duplicata de l'annuaire |
| **Le socle** (fork) | le code, la config webmail (`config.json`/`policy.json`), l'i18n | une table d'utilisateurs, des données métier |

**Le lien** entre personne SIS et compte Stalwart : **l'adresse du centre**
(`nom.prenom@mpstar.ma`) — identité chez cpgesis déjà, adresse des ~245
comptes hérités déjà. La liaison se constate par `x:Account/query`
(`name` + `domainId`), jamais en recopiant des identifiants.

**La convention de nom** : la `description` d'un `Role` Stalwart **est** le
nom du rôle (`staff`, `superStaff`…) — les `Role` n'ont pas de champ `name`,
la description sert de libellé ; le socle résout `roles` → `Custom{roleIds}`
→ `Role/get` → `description`, et obtient le nom de convention. Deux plans de
droits alignés par ce nom, jamais l'un recopiant l'autre (FOUNDATIONS, déc. 7) :
ce que le compte peut **dans Stalwart** = permissions du rôle ; ce que
l'application **montre à l'écran** = RBAC d'écran en base SIS.

**SIS est un client JMAP du contenu Stalwart** — au même titre, et en
suivant les patterns, de Bulwark : les routes serveur du socle parlent à
Stalwart avec les credentials de **qui agit** (le pass-through et le
contexte chiffré du fork, aucun compte de service), le même client JMAP,
les mêmes méthodes. Le portage des rôles par Stalwart n'est pas
cosmétique : c'est lui qui donne à SIS l'**accès privilégié** au contenu
(`staff`/`superStaff` portent l'écriture temporelle, `admin` porte tout
l'applicatif) — et c'est ça qui **simplifie la logique cpgesis** : la
diffusion des calendriers n'est plus un workflow à part avec son compte
publieur, c'est le même canal que le module calendrier de Bulwark.

## 4. Les rôles Stalwart — contenu arbitré

**L'étalon est amputé.** Le natif `user` (id `b`) perd, directement dans
son `enabledPermissions`, le **bloc d'écriture temporelle** et POP3 — un
élève consulte le temps, il ne l'écrit pas : le calendrier Bulwark d'un
élève est une vue de consultation, le temps du centre vient du SIS. Le
bloc retiré (identifiants camelCase, constat T1.1) :

- JMAP : `jmapCalendarCreate/Update/Destroy`,
  `jmapCalendarEventCreate/Update/Destroy/Copy` ;
- CalDAV : `davCalMkCol/Delete/Put/PropPatch/Copy/Move/Lock/Acl` ;
- POP3 : `pop3Authenticate/List/Uidl/Stat/Retr/Dele`.

Restent la consultation complète des événements et calendriers
(`jmapCalendarGet/Changes`, `jmapCalendarEventGet/Changes/Query/QueryChanges/Parse`,
`davCalPropFind/Get/Query/MultiGet/FreeBusyQuery`), le courrier, les
contacts, les fichiers, IMAP, Sieve, le self-service. **Piège** : le
retrait se fait en amputant la liste `enabledPermissions` du natif —
**jamais** en posant un `disabledPermissions` : le refus gagnerait à tout
niveau et interdirait aux rôles maison de ré-activer l'écriture pour
`staff`/`superStaff`. Le dashboard Stalwart édite les rôles natifs ; en
CLI, la voie robuste est `snapshot` → éditer → `apply` (T1.2). Les ~235
comptes qui portent `b` perdent l'écriture calendrier immédiatement —
aucun usage aujourd'hui, le calendrier n'est pas en service.

| Rôle | Base | Ré-activations (`enabledPermissions` du rôle) | Ajouts | Lecture cpgesis |
| --- | --- | --- | --- | --- |
| `eleve` | natif `user` amputé (id `b`, référencé par `roleIds`) | — | `sysRoleGet` (le socle résout l'appartenance) | l'élève : soi, rien d'autre — consulte le temps |
| `tutor` | `eleve` | — | — | le professeur : la différence est une **portée SIS** (ses classes, ses matières), pas une capacité serveur |
| `staff` | natif amputé | **le bloc d'écriture temporelle** (la poussée « Synchroniser » des écrans EDT/Agenda se fait avec ces droits) | `sysAccountGet/Query`, `sysDomainGet/Query`, `sysRoleGet/Query` | la scolarité **lit** l'annuaire, écrit la scolarité quotidienne |
| `superStaff` | `staff` | — | `sysAccountCreate/Update/Destroy`, `sysAccountPasswordGet/Update` (invitation, TOTP) | la direction écrit personnes et inscriptions |
| `admin` (porté par `sisadmin@`) | — (**énuméré, le plus étendu de tous**) | — (tout est énuméré) | **annuaire complet**, égal et au-delà de `superStaff` : `sysAccountGet/Query/Create/Update/Destroy`, `sysAccountPasswordGet/Update`, `sysDomainGet/Query` ; **écriture temporelle** (révoquer les événements poussés) ; réglages (singletons `sys*Get/Update`), observabilité (`sysLog*`, `sysTrace*`, `liveMetrics`…), files et actions MTA (`sysQueuedMessage*`, `action*`), `task*` de maintenance, TLS/DNS/DKIM/ACME, `sysRole*` **complet** (la mécanique des rôles), `impersonate` | tous les droits sur l'applicatif, même ceux déniés à `superStaff` ; aucun acte pédagogique |

Règles transverses :

- **jamais** `unlimitedRequests`, `unlimitedUploads`,
  `fetchAnyBlob`, `purge-*`, `undelete`, `restart`, `tenant-*` par défaut ;
  `impersonate` pour `admin` : **accordé (17 sept.)**, assistance
  d'incident, usage tracé ;
- les mécanismes d'**ACL restent** pour le courrier, les contacts et les
  fichiers : le partage y est un droit d'ACL ou de ressource de groupe,
  jamais de rôle (FOUNDATIONS) ; pour les **calendriers**, l'écriture
  entière — ACL comprises — est retirée aux élèves et professeurs : ils
  consultent, le temps du centre vient du SIS ;
- **les événements poussés ne se révoquent que par leurs créateurs** —
  `staff`, `superStaff` et `sisadmin` : les rôles `eleve`/`tutor` en sont
  incapables par construction (l'étalon amputé), et l'écran SIS de l'élève
  est en lecture seule ;
- **le dashboard Stalwart** (WebUI `/admin` de Stalwart, servie sur
  `mail.mpstar.ma`) est la surface d'`admin@` seul — **rien n'y mène
  depuis `az.mpstar.ma`** ; l'administration applicative vit sur le socle
  (`sisadmin@`) et par le CLI ;
- `defaultUserRoleIds` (singleton `Authentication`) passe à `eleve` — tout
  nouveau compte est élève par défaut, refus par défaut ;
- le cumul est permis (un compte peut porter plusieurs rôles) ; le RBAC
  d'écran prend le plus large. Chez cpge, le cumul `admin`+`tutor` de
  `boujaida.sadik` avait été tranché en retrait — il est resté `tutor` ;
  l'exploitation passe par `sisadmin@`.

## 4bis. Le code visuel — amendement du 19 sept.

**Le cahier des charges veut que `sis` et `lms` reprennent le code visuel de
Bulwark.** La première version du module ne s'y conformait pas : elle rangeait
ses écrans dans une **barre de menu horizontale**, quand les modules dont
l'usage est le plus proche du SIS — **Mail** et **Contacts** — portent le
leur dans une **barre latérale**. Un module maison qui invente sa navigation
se signale comme pièce rapportée, et c'est exactement ce qu'un fork ne doit
pas produire.

La convention à reprendre, telle que `components/layout/sidebar.tsx` et
`components/contacts/contacts-sidebar.tsx` la tiennent :

- une **barre latérale** à gauche du contenu, redimensionnable, repliée en
  barre du bas sur téléphone comme les autres modules ;
- les entrées **groupées par thème**, jamais en liste plate ;
- **chaque thème porte un intitulé pliable** — un chevron, un libellé, l'état
  mémorisé — rendu par le même motif que `SidebarSectionHeader` : chevron
  `ChevronDown`/`ChevronRight`, libellé `text-sm font-semibold`, la section
  repliée laissant un filet de séparation.

**Les thèmes viennent de cpgesis**, qui les a déjà éprouvés
(`apps/cpgesis/src/features/coquille/nomenclature.tsx`, `SECTIONS`) : *Ma
scolarité*, *Mes classes*, *Le temps*, *Classes*, *Équipe*, *Le trimestre*,
*Le centre*, *Moi*. Le périmètre 0.02 n'en active que deux — **L'annuaire**
(Inscriptions, Import) et **Moi** (Ma fiche) — les autres venant avec les
écrans du métier en 0.03. Reprendre le vocabulaire dès maintenant évite qu'il
se rejoue deux fois.

Et la règle que cpgesis attachait à sa nomenclature se reprend avec elle :
**tout écran qu'un rôle peut servir apparaît dans la barre**, et un écran qui
n'y entre pas n'entre pas non plus dans la base. *Cacher ne fait pas
interdire* — le garde vérifie toujours derrière — mais rien ne s'y promet qui
n'existe pas.

## 5. Les lots

Ordre dicté par un piège connu : **`sysAccountQuery` est aujourd'hui la sonde
d'admin du webmail** (`app/api/admin/auth/route.ts`, `checkStalwartAdmin`).
Tant qu'elle n'est pas revue, personne d'autre que l'admin ne peut porter
`sysAccountQuery` sans devenir « admin du webmail ». Donc : les rôles de
gestion (`staff`, `superStaff`) ne se posent qu'après le lot 3 déployé.

### Faits établis, cités par tous les lots

- **Instance Stalwart** : conteneur `stalwart` (v0.16.19), annuaire **interne**
  (RocksDB, `config.json` = pointeur seul), administration JMAP capability
  `urn:stalwart:jmap` porte `/jmap` (127.0.0.1:8080 derrière nginx) ; CLI
  `stalwart-cli` v1.0.12 dans `$PATH`, commandes `get/query/create/update/
  delete/describe/apply/snapshot` ; credentials : le mot de passe d'administration de Stalwart
  dans **le coffre** (compte `admin@mpstar.ma`) — sorti
  d'`azcpge.env` le 18 sept. (aucune ligne du socle ne le lit, et `azcpge.env`
  est injecté entier dans le conteneur), puis sorti du dépôt le 19.
- **Comptes existants** : ~245 hérités sans credential locale, sauf
  `boujaida.sadik` (repris à la main, 0.00) ; comptes de recette `recette@`
  et `recette-totp@` (TOTP actif) ; `admin@mpstar.ma` porte le rôle Admin
  natif.
- **Fork** : Next.js 15 App Router, arbre `app/` (pas de `src/`) ; onglets
  admin dans `stores/admin-tab-store.ts` + `app/(main)/admin/_tabs/` ;
  pass-through JMAP utilisateur : `app/api/account/stalwart/jmap/route.ts` +
  `lib/stalwart/jmap-passthrough.ts` ; **précédent de route admin→Stalwart** :
  `app/api/admin/oauth/setup/route.ts` (requireAdminAuth + JMAP
  `urn:stalwart:jmap`) ; self-service déjà écrit : `stores/account-security-store.ts`
  (`x:Account/get`, `x:AccountPassword/set`, TOTP) ; modules posés en route
  catch-all `app/(main)/[locale]/<module>/[[...segments]]/page.tsx` ; rail
  `components/layout/navigation-rail.tsx` (gated par capacité **et** policy
  `lib/admin/types.ts` / `lib/sidebar-apps.ts`) ; i18n : clés dans
  `locales/<locale>/common.json`, **27 locales**, gate
  `npm run test:translations` (fr/en traduits, les autres portent la valeur
  anglaise — règle posée en 0.00) ; bascule : `scripts/bascule.sh` (UNE
  commande) ; docker sous `deploy` ; opérations longues en tmux.
- **cpgesis** : dump de référence
  `/opt/cpge/.build/sauvegardes/avant-migration-2026-09-15T20-16-06-364Z.sql`
  (1,37 Mo) — personnes 229 (194 élèves + 35 candidats), inscriptions 194,
  classes 9, affectations 69, trimestres 3, paramètres (fuseau), traces 2 208 ;
  séances 3 567 / règles 133 / périodes 3 (**reste au dump — 0.03**) ; schéma
  éprouvé : `/opt/cpge/packages/db/src/schema/` ; RBAC en trois matrices :
  capacité `/opt/cpge/packages/domain/src/roles.ts` (rôle × domaine),
  transitions (`roles.ts`, table `TRANSITIONS`), portée
  `/opt/cpge/packages/acces/src/portee.ts` (lecture/écriture × objet) ;
  import CSV éprouvé : `/opt/cpge/apps/cpgesis/src/app/import` (simulation
  ligne à ligne, erreurs rendues dans le fichier, jamais de destruction
  implicite) ; CSV de rentrée : `/home/ubuntu/liste_eleves_2026.csv` (194
  élèves ; `NOM,PRÉNOM,,CLASSE,MAIL`), `/home/ubuntu/liste_ensignants_2026.csv`
  (34 lignes) ; le CSV mpstar des mots de passe
  (187 lignes) a été **détruit le 19 sept.** : ces valeurs n'ouvraient plus
  rien, les comptes hérités étant muets. Il n'existe donc plus aucune source
  de mots de passe hérités — ce que T5.4 supposait déjà.
- Correspondance des personnes de service (constatée chez cpge) :
  `bakal.najia` → `superStaff` ; `elhaddad.rim`, `essekhyry.meryem`,
  `idbarka.achraf` → `staff` ; `boujaida.sadik` → `tutor` (cumul `admin`
  retiré chez cpge) ; l'exploitation passe par `sisadmin@mpstar.ma`
  (créé en T1.3).

### Lot 1 — l'instance : constat et rôles élémentaires

**T1.1 — Constat de l'instance — exécuté le 17 sept.** (le relevé complet
est au journal : vocabulaire camelCase, ids `b`/`e`/`d`/`c`, defaults,
245 comptes, classes déjà groupes, `diffuseur@` présent). Les credentials :
accord de Sadik, le mot de passe d'administration de Stalwart lu dans
le coffre, jamais affiché, jamais consigné :

```sh
export STALWART_URL=http://127.0.0.1:8080 STALWART_USER=admin@mpstar.ma STALWART_PASSWORD=…
stalwart-cli query Role                 # rôles présents, ids des built-in
stalwart-cli get Role b                 # vocabulaire réel de enabledPermissions
stalwart-cli describe Permission        # l'enum entier (camelCase)
stalwart-cli get Authentication         # defaults courants (defaultUserRoleIds)
stalwart-cli query Account --fields name,description,roles --json   # état des comptes
```

**T1.2 — Amputation de l'étalon, puis pose de `eleve`, `tutor`, `admin`.**

1. **Amputer le natif `b`** du bloc d'écriture temporelle et POP3 (§ 4) —
   retrait de la liste `enabledPermissions`, **jamais** un
   `disabledPermissions` (piège § 4). La liste étant longue (200+), la voie
   robuste : `stalwart-cli snapshot` (plan JSON des rôles) → éditer la
   entrée de `b` à la main → `stalwart-cli apply`. Épreuve immédiate :
   `get Role b` montre le bloc absent ; `recette@` (encore `user` nu à ce
   stade) tente `jmapCalendarEventCreate` → refusé.
2. **Créer les rôles maison** (`stalwart-cli create Role`, description = le
   nom exact du rôle) : `eleve` = `roleIds: ["b"]` + `enabledPermissions:
   ["sysRoleGet"]` ; `tutor` = même contenu que `eleve` ; `admin` = le
   contenu énuméré § 4 — **le plus étendu de tous** : annuaire complet,
   écriture temporelle (révocation des événements poussés), exploitation
   complète, `impersonate` (accordé). **Piège connu** : la
   sérialisation exacte des `Set` (la doc les montre vides `{}`) se
   constate en posant et relisant — la relecture `get Role <id>` est le
   juge. Pas encore `staff`/`superStaff` (piège de la sonde — § 5).
3. **`defaultUserRoleIds` → `eleve`** : `update Authentication <id>
   --field 'defaultUserRoleIds=["<id-eleve>"]'` (forme à constater comme
   ci-dessus) — tout nouveau compte naît élève.

**T1.3 — Comptes d'essai et compte d'administration applicative.**
`recette@` reçoit `eleve`, `recette-totp@` reçoit `tutor`. Créer
**`sisadmin@mpstar.ma`** : `x:Account/set` create (ou `stalwart-cli create
Account/User`) — compte ordinaire de l'annuaire interne, mot de passe
généré **consigné par Sadik hors dépôt** (le sien, comme `admin@` en 0.00),
rôle maison `admin` (cumul possible avec d'autres rôles pour d'autres
comptes — le rôle, pas le compte, porte la capacité). Vérifier pour chacun :
le webmail marche (courrier, contacts, files ; partage de courrier, carnets
et dossiers), le self-service Security marche (mot de passe, TOTP), et
**aucun** ne voit l'onglet admin du webmail — y compris `sisadmin@` : son
rôle maison ne porte pas `sysAccountQuery`, l'ancienne sonde ne le voit
donc pas ; son accès admin Bulwark vient avec la bascule T3.2.
`boujaida.sadik` ne touche à rien : son rôle (`tutor`) vient avec la
reprise (T5.3).

**Épreuves négatives du temps (T1.3)** — la consultation seule des
`eleve`/`tutor` : créer un événement de calendrier en JMAP
(`jmapCalendarEventCreate`) → refusé ; en modifier un (`Update`) → refusé ;
en CalDAV (`PUT`/`PROPPATCH`) → refusé ; lire l'agenda (consultation,
export ICS, `FreeBusyQuery`) → permis. `sisadmin@`, au contraire, **crée
et modifie** un événement de son propre calendrier → permis : le rôle
`admin` porte l'écriture temporelle — il peut révoquer ce que SIS pousse.

**T1.4 — Fenêtre de transition de l'admin Bulwark.** Jusqu'au déploiement
de T3.2, l'onglet admin du webmail reste accessible à `admin@mpstar.ma`
(l'ancienne sonde `sysAccountQuery` le voit — rôle natif) et à personne
d'autre ; `sisadmin@` y entre après la bascule, et `admin@` en sort —
c'est la bascule de méthode, pas une coexistence. `admin@` garde en
permanence la main machine côté Stalwart (CLI, WebUI `/admin`), natif
conservé (arbitrage du 17 sept.). Vérifier les deux côtés après T3.3.

### Lot 2 — la base SIS

**T2.1 — Le conteneur.** `infra/sis/docker-compose.yaml` : `postgres:16-alpine`,
volume nommé `azcpge-sis`, réseau Docker partagé avec le socle (réseau
externe, comme `annuaire` chez Stalwart — à nommer `socle`), **aucun port
publié** (le socle y accède par le réseau, l'exploitation par
`docker exec`), healthcheck `pg_isready`. Démarrage sous `deploy`
(`sudo -u deploy -- docker compose -f infra/sis/docker-compose.yaml up -d`).
La base vit sa vie : **jamais** référencée par `scripts/bascule.sh` ni par
`docker-compose.deploy.yml` — elle ne bouge pas pendant les bascules du
socle (vérifier ces deux fichiers après pose).

**T2.2 — Le code d'accès dans le fork.** `drizzle-orm` en dépendance,
`drizzle-kit` en dev ; dossier `db/` à la racine du fork : `db/schema/`
(à l'image de `/opt/cpge/packages/db/src/schema/`), `db/migrations/`
(SQL écrit à la main, une étape nommée par fichier, verrou d'avis,
sauvegarde d'abord), `scripts/migrer-sis.mjs` (adapté de
`/opt/cpge/scripts/migrer.mjs` : jamais au démarrage). `SIS_DATABASE_URL`
dans `azcpge.env` et passé au conteneur
`azcpge` dans `docker-compose.deploy.yml` — qui déclare aussi le réseau
externe du lot T2.1 pour que le socle joigne la base (c'est un changement de
l'environnement du socle : il passe par la bascule, lui — mais **jamais en
même temps** qu'une migration de la base).

**T2.3 — Le schéma `0001-le-socle-sis`.** Reprise du non-temporel éprouvé de
cpgesis + les nouveautés du revirement :

- `personnes` : `email` (adresse du centre — **l'identité et la clé de
  liaison**), `mail_secondaire`, `prenom`, `nom`, `statut`
  (`candidat|eleve|ancien`), `etat_invitation` (`jamaisInvitee|invitee|
  entree` — colonne, pas déduction), `invitee_le`, `entree_le`, `cree_le` ;
- `classes` : `nom`, `niveau`, `annee_de_cycle`, `annee` ;
- `inscriptions` : personne × année × classe, `rang_concours`
  (`3/2|5/2|7/2` — jamais « redoublement »), `groupe_tp` (`G1|G2`, stocké,
  jamais recalculé) ;
- `affectations` : personne × classe × matière × année (ce qui donnera sa
  portée à un `tutor` — en 0.03) ;
- **`attributs_definitions`** (nom, libellé, type — la liste préétablie en
  dev : `telephone`, `adresse`, `moyenne_bac` ; extensible par `superStaff`)
  et **`attributs_valeurs`** (personne × définition × valeur) — les attributs
  métier, servis par le SIS seul (arbitrage du 17 sept.) ;
- **`rbac_ecrans`** (rôle × écran/action × `aucun|lecture|ecriture`) — le
  RBAC d'écran FOUNDATIONS ; seed du périmètre 0.02 : `inscriptions`
  (staff lecture, superStaff écriture), `fiche` (chacun soi ;
  staff/superStaff tout), `import` (superStaff seul) — et **`admin` en
  lecture/écriture sur tout** (tous les droits sur l'applicatif,
  jusque dans le RBAC d'écran) ;
- `traces` (ajout seul — trigger qui rejette UPDATE/DELETE, repris de cpge
  `0001-le-socle.sql` fin de fichier) ;
- `parametres` (clé plate ; `fuseau` = `Africa/Casablanca`) ;
- `trimestres` (les 3 bornes cpge — référence de l'année, utile dès 0.03).

**Heures** : `heureMurale` de cpge (`timestamp without time zone`, mode
string — jamais un instant) ; **aucun code ne porte de fuseau**, le fuseau
est une propriété du centre en `parametres`, les fonctions d'horloge le
prennent en argument (AGENTS).

**T2.4 — Épreuve de structure.** Le schéma passe en revue ce que cpge
garantissait : liste fermée d'objets, refus par défaut, la trace des écritures.
Les épreuves d'attaque (l'élève A n'atteint jamais l'objet de l'élève B)
viennent avec les routes du lot 4.

### Lot 3 — le socle apprend les rôles

**T3.1 — Route `GET /api/sis/session`.** Résout, avec les credentials
chiffrés du compte courant (`lib/stalwart/credentials.ts`,
`getStalwartCredentials` — précédent : `lib/stalwart/principal.ts`
`fetchPrincipalDisplayName`, qui sait déjà résoudre son propre compte) :
`x:Account/get` (soi) → `roles` ; si `Custom{roleIds}` → `Role/get` pour
résoudre les `description` (noms de convention). Réponse :
`{ roles: ["eleve"], ecrans: { inscriptions: "lecture", … } }` — les écrans
venant de `rbac_ecrans` (base SIS). Compte sans rôle maison (`user` nu) →
`roles: []` (public au sens SIS). Si `Role/get` est refusé à un compte
ordinaire : `sysRoleGet` est déjà dans le contenu de tous les rôles maison
(§ 4) — le constater ici et l'inscrire au journal.

**T3.2 — La sonde d'admin du webmail bascule.** `checkStalwartAdmin`
(`app/api/admin/auth/route.ts`) ne sonde plus `x:Account/query` : le mode
`auto` de `stalwartAdminAccess` reconnaît l'admin au **rôle `admin`** (la
session T3.1). C'est un **basculement de méthode, pas une coexistence** :
l'ancienne sonde disparaît dans le même déploiement. Adapter
`lib/__tests__/admin-auth-stalwart-access.test.ts`. Le commit dira pourquoi :
donner `sysAccountQuery` à `staff` (lot 4) rendait la sonde aveugle.

**T3.3 — Le squelette du module.** Route
`app/(main)/[locale]/sis/[[...segments]]/page.tsx` + `components/sis/sis-app.tsx`
(`linkSegments` pour les permaliens, modèle : `mail/`, `calendar/`). Écrans
0.02 : **Inscriptions** (liste, vide pour l'instant), **Ma fiche** (soi),
**Import** (superStaff), rangés dans une **barre latérale à thèmes pliables**
(§ 4bis) — la première version les portait en barre horizontale, corrigée le
19 sept. Rail : item `sis` gated par rôle ≠ `[]` **et**
policy `sisEnabled` (`lib/admin/types.ts` `SettingsPolicy` + `CONFIG_ENV_MAP`
+ défauts ; modèle : `calendarEnabled`). i18n : namespace `sis` dans les 27
`locales/<locale>/common.json`, gate `npm run test:translations`. Recette sur
téléphone (AGENTS) avant de dire livré.

**T3.4 — Recette du lot.** `npm run typecheck && npm run lint` + tests
(vérifier les scripts dans `package.json`), bascule en tmux sous `deploy`,
recette en ligne : `recette@` (eleve) voit le rail sis et Ma fiche ;
`recette-totp@` (tutor) pareil ; aucun onglet admin du webmail pour eux ;
`sisadmin@` voit l'onglet admin du webmail par la nouvelle détection (le
compte de Sadik reste `tutor` — il vient avec la reprise, T5.3).

### Lot 4 — l'annuaire administré

**T4.1 — Pose de `staff` et `superStaff`.** Le lot 3 est déployé (la sonde
est revue). `stalwart-cli create Role` pour les deux contenus § 4 (dont la
**ré-activation du bloc d'écriture temporelle** — la matière du bouton
« Synchroniser » de 0.03). Épreuve immédiate : un compte d'essai `staff`
voit l'annuaire SIS (écran Inscriptions en lecture) et **pas** l'onglet
admin du webmail ; il crée et modifie un événement de calendrier
(`jmapCalendarEventCreate/Update` → permis) quand un `eleve` ne peut pas.

**T4.2 — L'écran Inscriptions (liste).** Table des personnes (base SIS)
enrichie de l'état du compte Stalwart, **constaté par adresse** à chaque
rendu (pas de cache en base SIS — l'annuaire est maître) : `x:Account/query`
(`name` + `domainId`) → `x:Account/get` (`description`, `aliases`,
`memberGroupIds`, `roles`). Colonnes : nom, classe, rang, statut, invitation,
compte (`lié` / `muet` / `absent`), rôle. Routes : `app/api/sis/…` avec un
garde maison (rôle via `GET /api/sis/session` + `rbac_ecrans` — jamais une
confiance côté client ; « cacher ne fait pas interdire », cpge). Modèle de
route JMAP serveur : `app/api/admin/oauth/setup/route.ts` ; le garde
d'écriture vérifie `superStaff`.

**T4.3 — Le formulaire personne/inscription.** Champs SIS (prénom, nom, mail
secondaire, classe, année, `rang_concours`, `groupe_tp`) + les attributs
(lu depuis `attributs_definitions` — préétablis + ceux que `superStaff` a
définis via l'écran). Le formulaire écrit **d'abord en base SIS**
(l'inscription est un fait du métier), puis propose la poussée annuaire.

**T4.4 — La poussée JMAP (le geste).** Bouton explicite « Créer/aligner le
compte », exécuté **au nom du `superStaff`** (ses credentials, via la route
serveur) :

- liaison : `x:Account/query` par adresse → trouvé : `x:Account/set` update
  (`description` = « Prénom NOM », `aliases` += mail secondaire,
  `memberGroupIds` += groupe de la classe, `roles` = `Custom{roleIds}`) ;
  absent : `x:Account/set` **create** (mêmes champs + `credentials: {}` —
  compte muet, fidèle au § 13bis cpge : l'invitation est un geste séparé) ;
- la classe **existe déjà comme groupe** pour les 9 classes actuelles
  (constat T1.1 : `mpsi1`…`mpsi4`, `mp1`, `mp2`, `mps`, `ecs1`, `ecs2`) :
  la poussée se fait par `memberGroupIds` sur le compte. Une classe
  **nouvelle** (rentrée future) se crée alors comme `x:Account/set` create
  `@type: "Group"` (`name` = `mpsi5`, `domainId`, `description` = nom
  lisible) — et l'appartenance suffit ensuite (FOUNDATIONS : le calendrier
  d'une classe sera une ressource de son groupe — 0.03) ;
- l'invitation (poser un mot de passe initial / provisionner le TOTP) est un
  **second bouton**, et un geste d'intention distinct de l'inscription :
  `x:AccountPassword/set` ou `update Account` credentials (modèle AGENTS.md).
  **Deux portées** — par ligne, et par lot sur une sélection (T5.4). Elle part
  sur `personnes.mail_secondaire` ; une personne qui n'en a pas est rendue
  comme non invitable, jamais invitée dans le vide. L'état d'invitation
  (`etat_invitation`, `invitee_le`) passe en base SIS **dans le même geste**,
  et une invitation par lot qui échoue sur une ligne n'écrit pas « invitée »
  pour cette ligne-là ;
- tout échec JMAP se rend à l'écran sans écrire « succès » en base — la base
  SIS porte l'intention, l'annuaire porte le fait ; un compte `muet` lié est
  un état **licite** (l'import de la rentrée en produira beaucoup).

**T4.5 — Ma fiche.** L'élève/tutor voit **ses** attributs SIS (lecture de
`soi` uniquement — la route vérifie que la personne demandée a l'adresse du
compte courant) et le miroir de ses champs natifs Stalwart ; renvoi vers
l'onglet Security du webmail pour mot de passe/TOTP (self-service déjà
écrit). `staff`/`superStaff` lisent toute fiche (portée cpge `personne` :
lecture `tout`).

**T4.6 — Épreuves d'attaque** (reprendre l'esprit
`/opt/cpge/packages/acces/src/attaque.test.ts` en tests de routes) : un
`eleve` n'atteint jamais la fiche d'un autre (404, pas 403 — hors de portée
= introuvable, cpge) ; un `tutor` n'écrit rien ; un `staff` ne passe aucune
route d'écriture. Traces en ajout seul pour toute écriture et tout refus.

### Lot 5 — la rentrée

**T5.1 — Import CSV dans l'écran Inscriptions.** Modèle cpge `/import` :
fichier → **simulation ligne à ligne** → tableau des erreurs rendu (télé-
chargeable) → exécution explicite ; jamais de destruction implicite. Colonnes
attendues (celles des CSV réels) : `NOM,PRÉNOM,,CLASSE,MAIL` (mail =
secondaire, optionnel). Chaque ligne : inscription en base SIS + liaison au
compte Stalwart par adresse (les ~245 hérités sont des `lié muet`) + poussée
du rôle (`eleve` par défaut, `tutor` si ligne enseignant). **Protections** :
les **cinq comptes non-personnes** de l'annuaire sont exclus par liste —
`admin@`, `sisadmin@`, `recette@`, `recette-totp@`, `diffuseur@` (liste
révisée le 18 sept. : celle du constat T1.1 en nommait trois, `sisadmin@`
n'existait pas encore — il naît en T1.3 — et `admin@` avait été oublié) ;
doublons d'adresse rendus en erreur, jamais fusionnés en silence.

**T5.2 — Reprise du non-temporel cpgesis.** Script `scripts/reprendre-cpge.mjs`
(lecture du dump de référence — `psql` en lecture sous `deploy`, ou relecture
hors ligne du `.sql`) : personnes 229, inscriptions 194, classes 9,
affectations 69, trimestres 3, `parametres.fuseau`. Le temporel (séances,
règles, périodes) **reste au dump** — le dump est la mémoire, 0.03 le relira.
Les 2 208 traces restent au dump : elles appartiennent à cpgesis.

**T5.3 — Bascule des rôles des comptes réels.** Guidée par la reprise (qui
sait qui est qui) : élèves + candidats → `eleve` (229 − enseignants −
scolarité) ; enseignants (affectations) → `tutor` ; scolarité → `staff` ;
direction → `superStaff` (correspondance § 5). `x:Account/set` update `roles`
pour chaque compte lié. **Basculement, pas coexistence** : après le lot,
plus aucun compte de personne ne porte le `user` nu — restent hors bascule
les cinq non-personnes de T5.1, et **les deux administrateurs d'abord** :

- **`admin@mpstar.ma` garde son rôle Admin natif** — la main machine de
  Stalwart, sur `mail.mpstar.ma`, et rien n'y mène depuis `az.mpstar.ma`.
  Une bascule qui le balaierait en `eleve` décapiterait le serveur de
  courrier ;
- **`sisadmin@mpstar.ma` garde le rôle maison `admin`** — l'admin applicatif
  du socle : Bulwark, SIS compris. C'est le seul compte par lequel le
  tableau de bord s'ouvre depuis la bascule T3.2 ;
- `recette@`/`recette-totp@` portent déjà `eleve`/`tutor` (lot 1) et
  `diffuseur@` attend son sort (0.03, § 7).

**Le script de bascule part de la liste des personnes, jamais de la liste
des comptes** : c'est ce qui rend l'oubli impossible plutôt que rattrapé —
un compte sans ligne « personne » n'est pas un compte à basculer. Comptage
croisé de recette :
base SIS vs annuaire (N
personnes / N liés / N roleés), rendu à l'écran Import.

**T5.4 — Politique des mots de passe — actée (17 sept.), précisée (18 sept.).**
**L'inscription et l'activation sont deux gestes, jamais un seul.** L'import
et le formulaire écrivent en base SIS et lient le compte de l'annuaire ; le
compte **reste inactif** (muet, `credentials: {}`) — 240 des 246 comptes le
sont aujourd'hui. Rien ne s'active en s'inscrivant.

**L'invitation est une intention**, et elle a **deux portées, jamais une
seule** : **par ligne** (une personne, depuis sa fiche ou sa ligne de la
liste) et **par lot** (une sélection, un geste, N invitations). Le lot n'est
pas une commodité : « au fil de l'eau » sur 240 personnes est une règle juste
et inapplicable un matin de rentrée — et un geste par lot reste le geste
explicite de son auteur, avec ses credentials (FOUNDATIONS : pas de minuteur,
pas de compte de service ; le travail en série n'est pas l'automatisme).

**L'invitation part sur l'adresse secondaire** (`personnes.mail_secondaire`) —
la seule que la personne sait déjà relever : son adresse du centre est
précisément ce que l'invitation lui ouvre. Conséquence à traiter dans
l'écran : **une personne sans adresse secondaire ne peut pas être invitée**
(sur les listes de rentrée, 194 élèves sur 195 en ont une, 32 enseignants sur
34). L'écran les rend comme telles — jamais une invitation silencieusement
perdue — et l'adresse se saisit avant l'envoi.

Le CSV mpstar des mots de passe n'est plus : **détruit le 19 sept.**, il
n'ouvrait plus rien. La règle qu'il illustrait tient d'autant mieux qu'il n'y
a plus de source du tout.

### Lot 6 — recette et clôture

**T6.1 — Vérifications croisées.** Par rôle, sur l'instance et le socle en
ligne : ce que chacun voit (rail, écrans, données) conforme à `rbac_ecrans`
et à la portée cpge ; les épreuves d'attaque passées ; les traces écrites.

**T6.2 — Responsive.** Chaque écran nouveau vérifié sur téléphone (condition
de livraison AGENTS) — Inscriptions, formulaire, fiche, import.

**T6.3 — Bascule, tag, publication.** `scripts/bascule.sh` (tmux, sous
`deploy`) ; tag `v0.02` (un chantier qui livre est étiqueté de son numéro —
prd/README) ; commit de clôture + **push forge jusqu'au bout** (FOUNDATIONS,
déc. 5). Le journal reçoit les réponses aux Questions restées ouvertes.

**T6.4 — Section d'état du plan.** À la livraison : ce qui était prévu et ce
qui a réellement eu lieu, côte à côte (prd/README) — pas de réécriture.

## 6. Les commits

Un commit par étape, conventional commits en français, corps = pourquoi ; le
bloc de fin `Chantier: 0.02` / `Lot: n — nom` / `Reste: …` /
`Co-Authored-By: …` (AGENTS). Chaque lot qui se montre se pousse sur la forge.

## 7. Ce qui reste à trancher

Rien de bloquant ne reste à trancher — les Questions du chantier sont
closes (journal, 17 sept.) : l'administration se sépare (`admin@` natif
conservé, seul sur le dashboard `mail.mpstar.ma` ; `sisadmin@` applicatif,
le plus étendu), `impersonate` accordé au rôle `admin` (usage tracé), le
`diffuseur` attend 0.03, et le **workflow des calendriers change
complètement** — la poussée vient des écrans EDT/Agenda de SIS par
`staff`/`superStaff` (bouton « Synchroniser »), élèves et professeurs
consultent en lecture seule, les événements poussés ne se révoquent que
par leurs créateurs (§ 8). Restent des **constats à faire à la pose**
(T1.2) : la référenciation du built-in `b` dans les `roleIds` d'un rôle
maison, la forme sérialisée des `Set`, la résolution `Role/get` par un
compte ordinaire (`sysRoleGet` suffit-il ?), et — à titre d'information
seulement, la règle étant que personne n'y va — ce que la WebUI Stalwart
de `mail.mpstar.ma` montrerait à `sisadmin@` s'il s'y rendait.

## 8. La descendance

- **0.03 — le métier du SIS** : ses écrans reprennent **le code visuel arrêté
  en § 4bis** — barre latérale, thèmes pliables, vocabulaire de cpgesis — et
  activent les thèmes que 0.02 laisse dormants (*Le temps*, *Classes*,
  *Équipe*, *Le trimestre*). Au programme : le temporel et les écrans (séances, règles
  RRULE, périodes, agenda, EDT, appel, devoirs/notes, appréciations, conseil,
  notifications), la reprise des 3 567 séances, la portée complète
  (`sesClasses`/`sesMatieres`/`sesSeances`), le cahier de textes. **Le
  workflow de diffusion change complètement par rapport à cpge 0.09** :
  plus de compte publieur — **SIS est un client JMAP du contenu Stalwart,
  au même titre et suivant les patterns de Bulwark** (§ 3) ;
  `staff`/`superStaff` poussent les événements vers les calendriers
  Stalwart depuis les écrans EDT et Agenda, par un bouton « Synchroniser »
  (geste explicite, leurs credentials) ; les élèves et professeurs
  consultent en lecture seule, dans SIS (leurs emplois du temps) et dans
  Bulwark (calendriers partagés et events poussés dans leurs calendriers
  personnels) ; **les événements poussés ne se révoquent que par leurs
  créateurs** — `staff`, `superStaff`, `sisadmin` ; `diffuseur@` devient
  sans objet et son sort se règne là. **À trancher en 0.03** : la mécanique
  JMAP exacte de l'écriture chez autrui (partages posés au geste
  d'inscription ? la voie que la recette révélera ?) et les calendriers
  cibles de la poussée (calendriers de classe seuls, ou calendriers
  personnels aussi). Le numéro se posera à l'ouverture (prd/README :
  l'agent tient le versionnage).
- **Au-delà** : le LMS, le colloscope (exclu du socle cpge, chantier à soi),
  la fabrique de bulletins (Typst).

La frontière 0.02/0.03 : **l'annuaire vivant et ses droits** vs **le métier**.
0.02 livre : des comptes portant des rôles accordés, des personnes inscrites,
des classes en groupes, une rentrée importable — le SIS peut naître dessus.

## 9. État à la livraison — 19 sept. 2026

*Ajoutée à la clôture, le plan ci-dessus n'est pas réécrit : ce qui était prévu
et ce qui a eu lieu se lisent côte à côte (prd/README).*

**Ce qui est livré, et qui tourne.** Les cinq rôles sont posés sur l'instance
et portés par les **246 comptes** du centre. La base du SIS tient **230
personnes**, leurs inscriptions, neuf classes et les affectations reprises de
l'ancien outil. Le module `sis` est dans le socle, à sa place dans la barre
latérale comme le courrier ou les contacts. Trois écrans vivent : la liste des
**Inscriptions**, le **formulaire** d'une personne — avec le bouton qui crée
son compte dans l'annuaire et lui envoie son invitation — et **Ma fiche**.
L'**import de la rentrée** lit le fichier du centre, le simule d'abord, et
n'écrit que sur demande.

**Trois choses ont eu lieu que le plan n'avait pas prévues**, chacune née d'un
constat de Sadik ou d'une vérification sur le terrain :

1. **La forme des noms est devenue une règle du produit** — NOM en capitales,
   Prénom capitalisé — tenue partout où l'on inscrit, et appliquée aux 229
   personnes déjà en base. Elle n'était dans aucun lot ; elle y est parce que
   l'annuaire, lui, en avait déjà une.
2. **Les fonctions du centre ont quitté le code pour la base.** Nommer une
   directrice ne demande plus un déploiement. Sans cela, pousser son compte
   depuis l'écran l'aurait rétrogradée en élève — la scolarité aurait défait
   l'organigramme sans le savoir.
3. **Le module `sis` a été remis au contrat complet de la barre latérale.**
   Le « + » des applications manquait en vue SIS : le symptôme minuscule d'une
   intégration partielle. Une épreuve compare désormais `sis` à un module
   d'origine, pour que le prochain écart se dise tout seul.

**Un chantier a dû s'insérer en cours de route** : `0.02.1`, sur les
déconnexions intempestives. Il n'était pas prévisible depuis ce plan — il est
né d'un usage réel, et il a son propre dossier.

**Ce qui reste ouvert, et qui appartient à Sadik.** La recette humaine de
`0.02.1` (l'horloge de 30 minutes, deux onglets, le bouton Retour), le réglage
*Branding → Login Subtitle* à `{centre}`, et une question posée au journal :
sur téléphone, la table des Inscriptions défile horizontalement dans son cadre
— huit colonnes. Rien ne déborde, mais c'est à l'usage qu'on saura si cela se
tient au doigt ou s'il faut une forme en cartes. Les deux comptes de recette
(`recette@`, `recette-totp@`) survivent volontairement tant que cette recette
n'est pas close ; ils se détruisent avec elle.

**Ce que 0.02 ne dit toujours pas** : le métier. Aucune séance, aucun devoir,
aucune note. C'était la frontière annoncée (§ 8), et elle a tenu.
