# Étude de faisabilité — chantier 0.10

**Méthode** : confronter chaque idée du plan à deux réalités, et rien d'autre —
(a) **le code** du clone officiel `webmail` 1.9.2 (`/home/ubuntu/bulwark/webmail`),
(b) **le binaire déployé** `ghcr.io/bulwarkmail/webmail:latest` (conteneur
`bulwark`, `node server.js`, node v24.19, env et volumes du 16 septembre 2026).

Chaque confrontation conclut **ÉTABLI**, **À MESURER** ou **BLOQUÉ**. Document
en ajout : une entrée par point, datée. Aucun effet de bord hors de ce dossier.

## 1. Comment Bulwark organise ses données (question du 16 septembre)

**Réalité du code.** Aucune dépendance base dans `package.json` (pas de SQL, pas
de NoSQL : le listing est tout client — zustand, next-intl, tiptap, otpauth…
`package.json:dépendances`). L'état de l'application est **des fichiers JSON sur
disque** :
- `config.json` et `policy.json` — `lib/admin/config-manager.ts:35` (lecture),
  `:129,138,156,177` (écriture), en `readFileSync`/`writeFileSync` ;
- `admin.json` — mot de passe d'admin et profil, `lib/admin/password.ts:20`,
  `lib/admin/types.ts:4` (« Operator-authored admin record. Lives in admin.json ») ;
- les chemins sont réglables, défaut `<cwd>/data/admin` — `lib/admin/paths.ts:10-26` ;
- rien d'autre : pas d'ORM, ni d'IndexedDB côté serveur.

**Réalité du binaire.** Image `webmail:latest`, `entrypoint docker-entrypoint.sh`,
`cmd node server.js` (serveur **standalone Next**, pas un binaire compilé).
Volumes montés : `/app/data/settings`, `/app/data/admin`, `/app/data/admin-state`,
`/app/data/telemetry`, et `/plugins-src` (qui est `PLUGIN_DEV_DIR` — l'env le
confirme : `PLUGIN_DEV_DIR=/plugins-src`). Le volume de télémesure est neutre
(`BULWARK_TELEMETRY=off`).

**Ce qui en découle.** Les données des utilisateurs (courrier, calendrier,
contacts, fichiers) ne vivent **pas** dans Bulwark : elles vivent dans Stalwart,
jointes en JMAP (navigateur ou passage serveur `app/api/account/stalwart/jmap/`).
Bulwark ne tient ni base utilisateurs ni table : l'identité est la session JMAP,
le compte calendrier se résout par `session.primaryAccounts["urn:ietf:params:jmap:calendars"]`
(client et serveur). « Le temps déposé dans Stalwart » est donc **naturel** : le
socle n'a pas d'autre maison pour une donnée d'utilisateur que Stalwart.

**Verdict : ÉTABLI.** La base du SIS reste le dépôt du non-temporel ; Stalwart
porte le temporel — c'est cohérent avec la ligne 4 du plan. À garder pour la
suite : Bulwark ne fournit **aucun** stockage réutilisable pour `sis` ; le
stockage temporel maison passera par Stalwart, le non-temporel par la base du SIS.

## 1bis. Comment Stalwart organise ses données (précision du 16 septembre)

La question portait sur Stalwart lui-même, pas sur Bulwark.

**Réalité de la machine.** Le serveur en place (`stalwartlabs/stalwart:v0.16.19`,
`--config /etc/stalwart/config.json`) déclare un backend unique :
`/opt/mail/etc/config.json` = `{"@type":"RocksDb","path":"/var/lib/stalwart/data"}`.
C'est un **bootstrap** : tout le reste de la configuration vit dans le store.

**Réalité du store** (`/opt/mail/data/data/`) : fichiers propres à RocksDB —
`.sst` (tables triées), `.log` (journal d'écriture), `.blob` de 30 Mo (gros
messages), `CURRENT`, `MANIFEST`, `IDENTITY`, `LOCK`. Aucun fichier SQL.

**Ce qui en découle.**
- Un seul espace **clé-valeur** porte tout : boîtes, messages, état JMAP
  (calendriers et événements en JSON sous clés composites `{compte}{collection}{clé}`),
  comptes. Pas de table, pas de document au sens NoSQL.
- Le backend est **interchangeable** (RocksDB, FoundationDB, PostgreSQL,
  SQLite selon la version de Stalwart) — décision de déploiement, pas fait du
  métier.
- On **n'écrit jamais dans le store directement** : on passe par les API que
  Stalwart expose (JMAP, CalDAV/CardDAV, administration).

**Verdict : ÉTABLI.** « Le temps source de vérité dans Stalwart » = des
événements JMAP (JSON) dans RocksDB, réglés par les mêmes canaux que le
calendrier de Bulwark. Le « puisage par script » des mesures de temps passe par
l'API JMAP/CalDAV, jamais par une table SQL. Le choix du moteur de stockage est
une option de configuration à réévaluer au déploiement.

## 1ter. Ce que Bulwark supporte face aux backends de Stalwart (16 septembre)

**Question** : Bulwark tient-il compte des formats de stockage que Stalwart sait
porter (RocksDB, FoundationDB, PostgreSQL, SQLite) ?

**Réalité du code.** Aucune dépendance au moteur : Bulwark parle à Stalwart en
**JMAP/HTTP seulement**, sur deux chemins :
- navigateur → Stalwart directement (découverte `/.well-known/jmap`, Bearer
  OIDC ou Basic tenus dans le navigateur — `lib/jmap/client.ts`) ;
- serveur Bulwark → Stalwart en *pass-through* (`app/api/account/stalwart/jmap/route.ts`),
  les identifiants dans un cookie chiffré, réservé au management.

`STALWART_FEATURES` (actif au déploiement, avec `SETTINGS_SYNC_ENABLED=true`)
ouvre ce qui est propre à Stalwart, toujours par JMAP :
- la capabilité **`urn:stalwart:jmap`** — méthodes de management `x:Account/get`,
  `x:AccountPassword/get|set`, `x:AppPassword/query|set`, `x:OAuthClient/query|set`
  (`lib/stalwart/jmap-passthrough.ts:7`, `lib/stalwart/principal.ts`) ;
- le nom affiché du principal en direct (`x:Account/get`) ;
- le pas-through serveur et la synchro des réglages.

**Verdict : ÉTABLI.** Le choix du moteur de store est neutre pour Bulwark et
pour notre fork — la seule exigence est la surface API JMAP (standard +
`urn:stalwart:jmap`). Partage « par nature » et mapping classe SIS →
groups/principals Stalwart se règlent à travers ces méthodes, pas dans un
format de stockage.

## 2. Le calendrier dans le socle (17 septembre)

**Question** : comment le module calendrier lit et écrit, et ce que « partagés
par nature » exige réellement de Stalwart.

**Réalité du code** (clone 1.9.2).
- Lecture/écriture, tout en JMAP (`lib/jmap/client.ts`) : `Calendar/get` avec
  une liste explicite de propriétés — `shareWith`, `myRights`, `isVisible`,
  `isDefault`, `includeInAvailability`, alertes (`client.ts:232-247`) ;
  `CalendarEvent/query` + `CalendarEvent/get` par fenêtre `{after, before}`
  (l'évaluation de récurrence est côté serveur) ; `CalendarEvent/set` en lots
  avec `sendSchedulingMessages` ; `CalendarEvent/parse` ; `CalendarTask/*`.
  L'état vit dans `stores/calendar-store.ts`, le compte calendrier se résout
  par `session.primaryAccounts["urn:ietf:params:jmap:calendars"]`.
- Partager, tout en JMAP : la pose se fait par un patch `shareWith/{principalId}`
  sur le calendrier (`client.ts:5395-5403`), avec la matrice complète
  `CalendarRights` — `mayReadFreeBusy, mayReadItems, mayWriteAll, mayWriteOwn,
  mayUpdatePrivate, mayRSVP, mayShare, mayDelete` (`types.ts:605-615`). Les
  cibles se résolvent par `Principal/query` + `Principal/get`, la disponibilité
  par `Principal/getAvailability` (free/busy). L'UI offre des profils
  freeBusy/read/readWrite/manager (`share-collection-dialog.tsx`).
- **Nuance qui pèse** : dans l'interface, « Shared » ne désigne pas un partage
  ACL entrant — `isShared = !isPrimary` (`client.ts:5888`) : ce sont les
  calendriers des **autres comptes de la session** (agrégation multi-comptes).
  Un calendrier partagé par ACL n'apparaît dans le compte destinataire que si
  Stalwart le renvoie dans son `Calendar/get` — le client n'en demande pas plus.
- Côté serveur, le précédent du socle pour un consommateur : `app/api/calendar-agenda/route.ts`
  (une seule capacité `CalendarEvent/query/get` par saison, DTO à l'extérieur).

**Réalité du binaire.** `JMAP_SERVER_URL=https://mail.mpstar.ma` ; routes
`/api/calendar-agenda`, `/api/caldav/discover`, `/api/fetch-ical` présentes.
Le socle n'apporte rien de plus côté serveur que le client JMAP.

**Verdict : ÉTABLI pour les mécanismes** — le SIS-créateur peut écrire exactement
comme le calendrier Bulwark (les méthodes sont là). **À MESURER / BLOQUÉ pour le
partage « par nature »** : la restitution d'un calendrier partagé par ACL dans le
`Calendar/get` du compte destinataire est un comportement **serveur** de Stalwart
— hors du client. C'est là, et là seulement, qu'a échoué la sonde du 15 septembre ;
c'est là que « le potentiel de Stalwart » se joue (résolution de principal, grants
par ACL, groupes/lists comme propriétaires : un calendrier de classe détenu par un
groupe dont chacun est membre serait visible chez chacun). La sonde du vrai compte
prof reste bloquée (second facteur du courtier).

## 3. Quels sous-projets de l'org entrent réellement dans le fork (17 septembre)

**Question** : quels dépôts de `bulwarkmail` participent à la formation du
déploiement, au-delà de `webmail`.

**Réalité des dépôts.**
- **Seul `webmail` forme une image d'application** (son Dockerfile : npm ci,
  next build, standalone). Rien d'autre n'y cuit.
- **`legacy-proxy` est un pont JMAP → IMAP**, pas l'inverse : il met un serveur
  JMAP devant une boîte IMAP/SMTP/Sieve/CardDAV existante, pour qu'un client JMAP
  (Bulwark) puisse viser un fournisseur qui n'a pas de backend JMAP. **Chez nous
  c'est l'inverse du besoin** : Stalwart EST le backend, natif JMAP et natif
  IMAP/SMTP — un client classique (Thunderbird) se connecte à Stalwart en direct
  (ports 993/465/587 déjà en écoute). `legacy-proxy` est d'ailleurs « pre-1.0,
  no third-party security audit ».
- **`relay`** : service séparé (image propre, port 3003) qui termine les
  `PushSubscription` JMAP vers FCM (mobile) et Web Push (PWA). **Optionnel** —
  nécessaire seulement pour les notifications push mobiles/PWA.
- **`dashboard`** : observabilité interne de l'org — hors champ.
- **`plugins` / `themes`** : exemples et gabarits ; nos plugins arrivent déjà par
  `PLUGIN_DEV_DIR` (`/opt/cpge/extensions → /plugins-src`) — à référencer, pas à
  embarquer.
- **`native`, `website`, `branding`, `homeassistant-jmap`** : applications et
  documentation — hors champ serveur. **Next.js est la seule voie dev.**

**Verdict : ÉTABLI.** Le fork `azcpge` = `webmail` seul. Le reste de la pile de
déploiement : Stalwart (déjà en place), Postgres en conteneur dédié, et au plus
`relay` (si l'on veut le push). `legacy-proxy` et `dashboard` sont écartés —
l'un par inutilité (Stalwart est le backend), l'autre par nature (interne).
## 4. L'identification : une session maison, Stalwart comme vérifieur (17 septembre)

**Question** : où vit la vérification d'identité quand le courtier sort, dans un
monde où tout s'appelle `az.mpstar.ma` ? Que garde le fork, que jette-t-il ?

**Réalité du clone (lignée 1.9.2).**
- `lib/auth/` : `crypto.ts` (chiffrage AES-GCM), `session-secret.ts`
  (`SESSION_SECRET`/`SESSION_SECRET_FILE`), `session-cookie.ts` (cookie
  `jmap_session`, slot 0 ; `jmap_session_{n}` au-delà), `verify-jmap-auth.ts`
  (sonde sur `/.well-known/jmap` avec `Authorization: Basic` : 401 = rejet des
  identifiants, 502/504 = échec de la sonde), `pair-reauth.ts`/`pairing-store.ts`
  et `active-account-slot.ts` (multi-comptes), `verify-jmap-auth.ts`.
- `lib/oauth/` : `pkce.ts`, `pkce-server.ts`, `token-exchange.ts`, `tokens.ts`,
  `discovery.ts`, `cookie-config.ts`.
- Routes déjà là : `app/api/auth/{impersonate, oauth/metadata, pair/create,
  pair/redeem, reauth/sso/complete, session, sso/start, sso/complete, token,
  totp-token-exchange, verify, stalwart-context}`.
- **`totp-token-exchange/route.ts`** est la clé : il échange
  `password + (TOTP optional)` contre des jetons **auprès de Stalwart 0.16+**,
  qui ne vérifie plus la convention historique `password$totp` — le MFA est un
  champ séparé, et le serveur répond `totp_required` (401) quand il manque. Le
  fork assume donc déjà un Stalwart qui **vérifie lui-même mot de passe et TOTP
  et rend des jetons OAuth**. `otpauth` (^9.5.0) est dans `package.json`.

**Faits côté serveur.** Le Stalwart déployé (v0.16.19) a une interface d'admin
sur `127.0.0.1:8080` ; la sonde calendrier du 15 septembre s'est authentifiée au
compte prof par mot de passe — **Stalwart l'a vérifié lui-même**, au moins pour
ce compte. Ses réglages (schéma d'authentification, délégation OIDC) vivent dans
la base RocksDB, pas dans un fichier lisible ici — à mesurer via l'API admin.

**Ce que ça dessine.**
- Hôte unique → une session, un cookie. **Le OIDC entre sous-domaines meurt** :
  plus de courtier, plus de verrou de session jamais résolu.
- L'écran = une page du socle (`/` landing + menu de connexion). La vérification
  part vers Stalwart par les mêmes voies que `totp-token-exchange` (URL publique,
  garde `url-guard`), jetons ramenés dans le cookie chiffré `jmap_session`
  (`lib/auth`), gating par `proxy.ts`, autorisation par les **roles lus dans sis
  (cpge-postgres) par adresse de principal**, coupés dans les **server
  components**.
- **Aucune table d'utilisateurs dans l'application.** La seule autorité de mots
  de passe est Stalwart (annuaire interne : comptes, groupes/lists — l'annuaire
  SIS de demain). Le TOTP est vérifié par Stalwart (mfa token) — **le socle
  n'émet pas de secret**, correction apportée par le code ; le socle fournit
  juste l'écran et le remonte `totp_required`.

**Décisions pour Sadik.**
1. Stalwart seule autorité de mots de passe (pas de table d'utilisateurs dans
   `sis`/`lms`) — recommandé.
2. TOTP vérifié par Stalwart, écran dans le socle — le chemin du code.

**Mesures restantes.**
- Lire les réglages auth de Stalwart (API admin `127.0.0.1:8080`) : schéma
  `Internal` vs `External` par compte, et le MFA. Déterminer si tous les comptes
  passent par Annuaire, qui viendra alimenter les comptes du centre.
- Confirmer sur l'instance que Stalwart sert bien son endpoint d'authentification
  (`/api/auth`) — la route `totp-token-exchange` l'assume.
- Passer le webmail de l'arrivée SSO (Authentik) au login password/TOTP du socle,
  et mettre le menu de connexion à sa place (`/`).
- Garder en tête la **matrice de transition** : tant que le courtier vit, les
  deux flux coexistent — vieux clients SSO, nouveau flux maison.

## 4bis. Réutiliser l'instance : la divergence des méthodes (17 septembre) — PROPOSITION À CONFIRMER

**Question** : Stalwart vit sur `mail.mpstar.ma` avec les données utilisateurs.
On garde l'instance. Reste la divergence des méthodes d'identification — comment
celle d'aujourd'hui (outpost LDAP du courtier) devient celle de demain (annuaire
interne) sans impasse ?

**Fait établi (sources Stalwart 0.16, forum d'appui)** : l'`Authentication`
singleton porte **un seul `directoryId`** — un annuaire actif, unique à
l'échelle du serveur, pour l'authentification **et** la résolution des
destinataires. Aucun repli, aucune composition ; par-domaine = licence
Enterprise. **Une coexistence permanente de deux méthodes serait l'impasse —
on la règle par un basculement, pas par une coexistence.**

**Proposition — l'invariant :**
- **Les boîtes sont la propriété des comptes, pas de la méthode.** Changer qui
  vérifie ne touche pas aux données → réutiliser l'instance est sûr.
- **Stalwart ne voit jamais qu'une méthode : l'annuaire interne.** Tout le
  reste — mot de passe, TOTP, plus tard Google/ministère — est arbitré dans le
  fork, qui ne présente à Stalwart que le compte interne. Le fork atteste
  *comment* on est venu ; Stalwart atteste *qui* l'on est, par une seule voie.
- Bonus de l'annuaire interne : résolution **hors ligne** des destinataires
  (le courrier arrive à un compte jamais connecté — l'inverse d'un OIDC
  externe) et app-passwords conservés pour les clients classiques.

**Le chemin en deux temps (règles du chantier : pas de migration destructive
dans le même passage qu'un déploiement ; étape nommée, sauvegarde, verrou) :**
- **Temps 1 — aujourd'hui, rien à casser** : le fork tourne contre la même
  instance ; son login mot de passe est vérifié par l'annuaire actuel (outpost
  LDAP du courtier). Prod et fork coexistent sur les mêmes boîtes.
- **Temps 2 — le basculement** : provisionner comptes et mots de passe (annuaire
  interne), passer le `directoryId` en fenêtre courte, le courtier part. Sur la
  fin de la vie du courtier : matrice de transition (vieux clients SSO, nouveau
  flux maison).
- **Demain — le social** : si un jour vient, deux voies compatibles avec
  l'invariant — (a) un fournisseur social ajouté au menu du fork, résolu en
  compte interne (aucun changement côté Stalwart) ; (b) un jour, au prix *d'un
  second basculement*, une Directory OIDC. On ne décide pas aujourd'hui ;
  l'architecture ne se ferme pas.

**À confirmer :** temps 2 est-il accepté comme trajectoire (basculement vers
l'annuaire interne) et l'invariant « le fork arbitre, Stalwart reste à une
méthode » ?
