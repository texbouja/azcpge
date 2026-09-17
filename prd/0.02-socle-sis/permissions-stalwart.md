# Permissions Stalwart v0.16 — référence de travail

Annexe du plan de 0.02. Établie depuis la doc officielle à jour du
15 sept. 2026 — pages `/docs/ref/permissions` (schéma) et
`/docs/auth/authorization/permissions` (sémantique) — pour arbitrer le
contenu des rôles maison. **Tout identifiant écrit ici reste à confronter au
serveur avant la première pose** (voir l'avertissement).

## Les deux vocabulaires — tranché par le serveur (17 sept. 2026)

La doc parle deux langues : la référence de schéma écrit en **camelCase**
(`emailSend`, `sysAccountCreate`) ; la page d'autorisation écrit en
**kebab-case** (`email-send`, `individual-create`). **Constat sur
l'instance (journal, T1.1) : l'enum `Permission` du serveur est en
camelCase** — `stalwart-cli describe Permission` énumère `authenticate`,
`jmapMailboxGet`, `impersonate`… Les rôles maison s'écrivent en camelCase.
Le CLI *affiche* les permissions en libellés anglais (c'est le rendu qui a
nourri `prd/fondations/role-permissions-stalwart.md`) ; la page
d'autorisation en kebab-case est un rendu éditorial, et sa table des rôles
built-in est **en retard sur le serveur** : le built-in `User` réel inclut
le self-service (API keys, app passwords, archived items, masked emails,
public keys, réglages de son compte) et `interactAi`.

Rôles présents sur l'instance : `e` System Administrator, `d` Tenant
Administrator, `c` Group, `b` User — des `Role` ordinaires, ids courts.

## Sémantique des permissions effectives

Les permissions se posent directement sur un compte, par **rôle**, ou au
niveau du tenant (hors sujet : mono-tenant). Chaque principal porte
`enabledPermissions`/`disabledPermissions`, enveloppés sur `Account`/`Group`
dans un mode `Inherit` / `Merge` / `Replace`. Calcul :

1. partir des permissions des rôles assignés ;
2. appliquer celles du principal selon le mode ;
3. intersecter avec le tenant ;
4. **soustraire toute `disabledPermissions`, à tout niveau — le refus gagne
   toujours**.

Phrase d'autorité : « **Permissions are an administrative policy; ACLs are a
user-level sharing mechanism.** » Les permissions disent ce qu'un principal
peut faire serveur-wide ; les ACL (IMAP/JMAP, par ressource) sont le mécanisme
de partage utilisateur. **Le partage n'est donc jamais un droit de rôle** —
c'est l'arbitrage FOUNDATIONS, et Stalwart l'exprime nativement.

L'objet `Role` : `description` (c'est **le libellé** — pas de champ `name`),
`roleIds` (héritage hiérarchique), `enabledPermissions`,
`disabledPermissions`. L'appartenance vit sur le principal : `Account.roles`
est un `UserRoles` = `User` | `Admin` | `Custom{roleIds}`.

## Rôles built-in

- **`user`** : tout le JMAP utilisateur (courrier, calendrier, contacts,
  fichiers, sieve, quotas, push, principals), tout IMAP (28), tout POP3 (6),
  tout ManageSieve (9), tout DAV (calendrier, cartes, fichiers, principals,
  42), `email-send`, `email-receive`, `calendar-alarms/scheduling-*`,
  `manage-encryption`, `manage-passwords`. **Sans** : gestion
  (comptes/groupes/rôles/domaines), réglages, logs, métriques,
  `impersonate`, `unlimited-*`, `blob-fetch`, `ai-model-interact`.
- **`admin`** : toutes les permissions.
- **`tenant-admin`** : user + gestion des comptes/groupes/rôles/listes du
  tenant, sans la config globale ni les permissions dangereuses.

Le built-in User est déjà bien taillé pour un élève : la restriction
pertinente est faible (POP3 en premier candidat). Les defaults se posent sur
le singleton `Authentication` : `defaultUserRoleIds`,
`defaultGroupRoleIds`, `defaultTenantRoleIds`, `defaultAdminRoleIds`.

## Permissions spéciales — jamais par défaut

`impersonate` (agir pour un autre : login `<cible>%<impersonateur>`),
`unlimitedRequests`, `unlimitedUploads`, `fetchAnyBlob` (blobs d'autrui),
plus `purge-*`, `undelete`, `restart`, `settings-delete`, `fts-reindex`,
`tenant-*`, `oauth-client-*` : toutes Admin-seules dans la table built-in.
Toute attribution est une décision explicite, jamais un héritage de confort.

## Règle des `sys*`

Générées pour chaque objet du serveur — **117 catégories** : 59 objets
(`sys<Objet>Get/Create/Update/Destroy/Query`) et 58 singletons
(`sys<Objet>Get/Update` seulement). Exemples : `sysAccount*`,
`sysRole*`, `sysDomain*`, `sysGroup*` (via `sysAccount*`, les groupes sont
des Accounts), `sysQueuedMessage*`, `sysLog*` ; singletons :
`sysAccountPasswordGet/Update`, `sysAccountSettingsGet/Update`,
`sysJmapGet/Update`, `sysImapGet/Update`, `sysSecurityGet/Update`…
En sus : 11 `action*` (rechargements, caches, pause/reprise de file MTA,
DMARC, spam) et 18 `task*` (indexation, alarmes, rapports, maintenance,
ACME, DKIM, DNS).

## Liste des permissions de base (référence de schéma, camelCase)

### Courrier — JMAP

| Permission | Description |
| --- | --- |
| `emailSend` / `emailReceive` | envoyer / recevoir des courriels |
| `jmapCoreEcho` | renvoyer l'entrée (test) |
| `jmapEmailGet/Changes/Query/QueryChanges/Create/Update/Destroy/Copy/Import/Parse` | courriels |
| `jmapEmailSubmissionGet/Changes/Query/QueryChanges/Create/Update/Destroy` | soumissions |
| `jmapMailboxGet/Changes/Query/QueryChanges/Create/Update/Destroy` | boîtes |
| `jmapThreadGet/Changes` | fils |
| `jmapIdentityGet/Changes/Create/Update/Destroy` | identités d'expéditeur |
| `jmapParticipantIdentityGet/Changes/Create/Update/Destroy` | identités de participant |
| `jmapVacationResponseGet/Create/Update/Destroy` | réponse d'absence |
| `jmapSearchSnippetGet` | extraits de recherche |
| `jmapQuotaGet/Changes/Query/QueryChanges` | quotas |
| `jmapPushSubscriptionGet/Create/Update/Destroy` | push |
| `jmapShareNotificationGet/Changes/Query/QueryChanges/Create/Update/Destroy` | notifications de partage |
| `jmapBlobGet/Copy/Lookup/Upload` | blobs (transverse JMAP) |
| `jmapPrincipalGet/Query/Changes/QueryChanges/GetAvailability/Create/Update/Destroy` | annuaire via JMAP |

### Calendrier

| Permission | Description |
| --- | --- |
| `calendarAlarmsSend` | alarmes par courriel |
| `calendarSchedulingSend` / `calendarSchedulingReceive` | invitations / réponses |
| `jmapCalendarGet/Changes/Create/Update/Destroy` | calendriers |
| `jmapCalendarEventGet/Changes/Query/QueryChanges/Create/Update/Destroy/Copy/Parse` | événements |
| `jmapCalendarEventNotificationGet/Changes/Query/QueryChanges/Create/Update/Destroy` | notifications d'événement |
| `davCalPropFind/PropPatch/Get/MkCol/Delete/Put/Copy/Move/Lock/Acl/Query/MultiGet/FreeBusyQuery` | CalDAV (13) |

### Contacts

| Permission | Description |
| --- | --- |
| `jmapContactCardGet/Changes/Query/QueryChanges/Create/Update/Destroy/Copy/Parse` | fiches |
| `jmapAddressBookGet/Changes/Create/Update/Destroy` | carnets |
| `davCardPropFind/PropPatch/Get/MkCol/Delete/Put/Copy/Move/Lock/Acl/Query/MultiGet` | CardDAV (12) |

### Fichiers — WebDAV

| Permission | Description |
| --- | --- |
| `jmapFileNodeGet/Changes/Query/QueryChanges/Create/Update/Destroy/Copy` | fichiers |
| `davFilePropFind/PropPatch/Get/MkCol/Delete/Put/Copy/Move/Lock/Acl` | WebDAV fichiers (10) |
| `davSyncCollection` / `davExpandProperty` | sync / expansion DAV |
| `davPrincipalAcl/List/Match/Search/SearchPropSet` | principals DAV (5) |

### IMAP — POP3 — ManageSieve

| Permission | Description |
| --- | --- |
| `imapAuthenticate` + 27 `imap*` (AclGet/AclSet/MyRights/ListRights/Append/Capability/Id/Copy/Move/Create/Delete/Enable/Expunge/Fetch/Idle/List/Lsub/Namespace/Rename/Search/Sort/Select/Examine/Status/Store/Subscribe/Thread) | IMAP complet |
| `pop3Authenticate/List/Uidl/Stat/Retr/Dele` | POP3 (6) |
| `sieveAuthenticate` + 8 `sieve*` (ListScripts/SetActive/GetScript/PutScript/DeleteScript/RenameScript/CheckScript/HaveSpace) | ManageSieve |
| `jmapSieveScriptGet/Query/Validate/Create/Update/Destroy` | Sieve via JMAP |

### Divers

| Permission | Description |
| --- | --- |
| `authenticate` / `authenticateWithAlias` | se connecter (alias compris) |
| `impersonate` | agir pour un autre utilisateur |
| `unlimitedRequests` / `unlimitedUploads` | contourner les limites |
| `fetchAnyBlob` | blobs d'autrui |
| `interactAi` | modèles d'IA |
| `oAuthClientRegistration` / `oAuthClientOverride` | clients OAuth |
| `scimAccess` | provisioning SCIM |
| `liveTracing` / `liveMetrics` / `liveDeliveryTest` | exploitation temps réel |

### Gestion (registre `sys*` — extraits utiles au SIS)

| Permission | Description |
| --- | --- |
| `sysAccountGet/Create/Update/Destroy/Query` | comptes et groupes (objets `Account`) |
| `sysAccountPasswordGet/Update` | credentials d'un compte (mot de passe, TOTP) |
| `sysAccountSettingsGet/Update` | réglages d'un compte |
| `sysRoleGet/Create/Update/Destroy/Query` | rôles |
| `sysDomainGet/...` | domaines |
| `sysMailingList*` | listes de diffusion |
| `sysLog*`, `sysTrace*`, `sysTracer*` | observabilité |
| `sysQueuedMessage*` | files MTA |
| singletons `sys<Réglage>Get/Update` | configuration serveur |

## Méthode d'arbitrage des rôles maison (pour le plan)

- **L'étalon `user` est amputé** (arbitrage Sadik du 17 sept. : les élèves
  et professeurs consultent le temps, ne l'écrivent pas ; le dashboard
  Stalwart sait éditer les natifs) : retrait du **bloc d'écriture
  temporelle** — JMAP `jmapCalendarCreate/Update/Destroy`,
  `jmapCalendarEventCreate/Update/Destroy/Copy` ; CalDAV
  `davCalMkCol/Delete/Put/PropPatch/Copy/Move/Lock/Acl` — et de POP3
  (`pop3*`). Retrait de la liste `enabledPermissions`, **jamais** un
  `disabledPermissions` (le refus gagnerait à tout niveau et interdirait
  la ré-activation). Restent la consultation complète, le courrier, les
  contacts, les fichiers, IMAP, Sieve, le self-service, les ACL de
  courrier/carnets/dossiers.
- **`eleve`** : l'étalon amputé par `roleIds: ["b"]` (à confirmer à la
  pose), sans rien ré-activer. Ajout : `sysRoleGet` (le socle résout
  l'appartenance).
- **`tutor`** : même contenu serveur que `eleve` — la différence du
  professeur (ses classes, ses matières, ses séances) est une **portée
  SIS**, pas une capacité serveur.
- **`staff`** : `eleve` + **ré-activation du bloc d'écriture temporelle**
  (la poussée « Synchroniser » des écrans EDT/Agenda, chantier 0.03) +
  lecture de l'annuaire (`sysAccountGet/Query`, `sysDomainGet/Query`,
  `sysRoleGet/Query`). Chez cpgesis, le staff **lit** les listes sans les
  écrire — la séparation des pouvoirs se transcrit.
  **Piège connu** : `sysAccountQuery` est aujourd'hui la sonde
  d'admin du fork (`app/api/admin/auth/route.ts:107`) — la détection doit être
  revue **avant** de donner cette permission à staff.
- **`superStaff`** : `staff` + gestion complète de l'annuaire
  (`sysAccountCreate/Update/Destroy`, `sysAccountPasswordGet/Update` pour
  l'invitation et le TOTP). La mécanique des rôles (`sysRoleCreate/…`)
  relève de l'exploitation.
- **`admin` (exploitation, porté par `sisadmin@`)** : **le plus étendu de
  tous** — annuaire complet (égal et au-delà de `superStaff`),
  **écriture temporelle** (révoquer les événements poussés : un créateur
  possible), singletons de réglages (`Get/Update`), observabilité, files et
  actions MTA, `task*` de maintenance, TLS/DNS/DKIM, `sysRole*` complet.
  `impersonate` : **accordé (17 sept. 2026)**, assistance d'incident, usage
  tracé. Pas `unlimited*`/`fetchAnyBlob` sans besoin nommé. Règle de
  surface : le dashboard Stalwart (`mail.mpstar.ma`) reste à `admin@`
  seul — rien n'y mène depuis `az.mpstar.ma`.
