# 0.15 — L'identité dans le socle

Sadik, 1ᵉʳ oct. 2026 : **on sort l'authentification de Stalwart.**
Stalwart n'est pas fait pour assurer l'identification d'autres
applications ; il a sa propre logique, que justifient ses exigences de
sécurité — et chacune de ses montées peut la changer sous nos pieds. La
montée en v0.16.24 l'a montré : un délai de garde de 30 s sur les
connexions inactives, sans préavis au navigateur, et la connexion au socle
échoue chez ceux qui reviennent (journal, 1ᵉʳ oct.).

Ce chantier touche `FOUNDATIONS.md` : son lot 0 est une **décision**, pas
une saisie, et rien ne s'écrit avant elle.

## 1. L'arbitrage proposé

Ce que dit `FOUNDATIONS.md`, § *L'hôte et l'identité* :

> tout ce qui atteste vit dans Stalwart, seule autorité des mots de passe —
> aucune table d'utilisateurs dans l'application.

Ce qui le remplacerait :

> **Le socle atteste.** Il tient l'identité — comptes, mots de passe, TOTP,
> clés d'accès, comptes Google liés — et il est le **fournisseur
> d'identité** (OIDC) du centre. **Stalwart est son client** : il reçoit un
> jeton signé par le socle et le vérifie hors ligne, par les clés publiées
> du socle. Stalwart ne voit plus un mot de passe.
>
> **Le navigateur ne parle qu'au socle.** Le courrier passe par lui : le
> socle relaie JMAP vers Stalwart avec le jeton de qui agit. Aucune requête
> du navigateur ne dépend plus des réglages HTTP de Stalwart.
>
> Le socle crée les comptes : une boîte existe dans Stalwart dès
> l'inscription, pas à la première connexion.

Ce qui ne change pas : **une seule méthode chez Stalwart** (l'annuaire OIDC
du socle remplace l'annuaire interne, par basculement), les rôles Stalwart
nommés comme ceux du SIS, aucun compte de service, les deux plans de droits.

## 2. La brique : Better Auth

Bibliothèque TypeScript, **dans** le fork, sur la base PostgreSQL du SIS —
pas un serveur de plus. Retenue contre :

| | pourquoi non |
| --- | --- |
| Authentik | surdimensionné ; les rôles derrière un abonnement (Sadik) |
| Keycloak, Zitadel | un serveur d'identité à part entière, à opérer à côté |
| Auth.js | pas de TOTP, pas de mode fournisseur d'identité |
| une solution maison | Google et les clés d'accès à tenir, et la sécurité à refaire |

Ce qu'elle apporte, en greffons officiels et ouverts : mot de passe, TOTP,
clés d'accès, connexion Google, administration (rôles, sessions,
bannissement), limitation de débit, et **le mode fournisseur OIDC**.

Version à poser : **1.7.7** (`better-auth`, `@better-auth/oauth-provider`,
au 1ᵉʳ oct.). On ne lit que sa documentation (AGENTS.md).

### 2.1 Lu dans la 1.7.7 (lot 1)

- `better-auth`, `@better-auth/oauth-provider`, `@better-auth/passkey`,
  tous en **1.7.7** ; la documentation du site décrit la dernière version :
  les options se vérifient dans les types posés (`node_modules`).
- **Fournisseur** : `jwt()` puis `oauthProvider({ loginPage, consentPage,
  … })` ; découverte à `{issuer}/.well-known/openid-configuration`, clés à
  `/jwks` ; clients enregistrés par `adminCreateOAuthClient` (secret,
  `skip_consent`), droits par client par `clientPrivileges` ; revendications
  par `customAccessTokenClaims`, `customIdTokenClaims`,
  `customUserInfoClaims`.
- **Le jeton du socle pour Stalwart** n'a pas besoin du parcours OAuth : le
  socle, émetteur, le **signe lui-même** par le greffon `jwt`, à l'audience
  `stalwart`, court, au nom de qui agit.
- **TOTP** : `twoFactor()` — la connexion par mot de passe rend
  `twoFactorRedirect`, puis `verifyTotp` ; codes de secours.
- **Clés d'accès** : `@better-auth/passkey` — `rpID`, `rpName`, `origin`.
- **Télémétrie** : Better Auth embarque un paquet de télémétrie ; elle se
  coupe (`telemetry: { enabled: false }`).

## 3. Ce que Stalwart v0.16.24 impose (sa documentation)

- **Un seul annuaire actif** (`Authentication.directoryId`) : passer de
  l'annuaire interne à l'OIDC est un basculement.
- **Le jeton** : JWT vérifié hors ligne par les clés découvertes à
  `/.well-known/openid-configuration` ; à défaut, l'*userinfo*. Audience
  exigée (`requireAudience`, `stalwart` par défaut), portées `openid` et
  `email`, identifiant tiré de `preferred_username` (`claimUsername`).
- **Un compte inconnu ne reçoit pas de courrier** tant qu'il ne s'est pas
  connecté une fois. La synchronisation SCIM est payante : le socle crée
  donc la boîte lui-même, par JMAP, comme le SIS le fait déjà.
- **Les clients de courrier** (Outlook, Thunderbird, Mail) ne savent pas
  présenter un jeton. **Sans objet** : aucune obligation de les servir
  (Sadik).

## 4. Les mots de passe

**Tous sont réinitialisés, et chacun reçoit une invitation** (Sadik). La
plateforme n'est pas en production : ses comptes ont été distribués pour
qu'on l'essaie, et aucun mot de passe n'a de valeur à garder. L'invitation
fait choisir un mot de passe, ou lier un compte Google.

Rien ne se reprend de Stalwart — il ne rend d'ailleurs pas ses empreintes
(`secret` lu : `****`, vérifié le 1ᵉʳ oct.).

## 5. Google et les clés d'accès

L'idée (Sadik) : chacun entre avec ce que son téléphone sait déjà faire.

- **Google**, sur Android et Chrome : un projet Google Cloud et un client
  OAuth, gratuits.
- **Les clés d'accès** (passkeys), sur iPhone : Face ID ou Touch ID, la clé
  dans le trousseau iCloud — et de même dans le gestionnaire de Google sur
  Android. Greffon officiel de Better Auth, sans compte chez Apple.
- **Pas d'Apple** : « Se connecter avec Apple » exige l'Apple Developer
  Program, payant, même pour un site sans application. Pas de compte
  développeur (Sadik) : Apple est écarté.

Règle :

- **On ne crée jamais un compte par Google** : les comptes naissent de
  l'inscription. Un compte Google **se lie** à un
  compte existant — depuis les réglages, une fois connecté, ou par le lien
  d'invitation. On ne lie jamais par l'adresse.

## 6. L'atelier, second client

Sadik, 1ᵉʳ oct. : remettre l'atelier (Overleaf, `tex.mpstar.ma`) en OIDC.
Le fork posé (`yu-i-i/overleaf-cep`, `/opt/atelier/source`, commit
`32c6e48`) porte un module OIDC générique (`OVERLEAF_OIDC_*`) : il était
client du courtier jusqu'au 17 sept. Il devient **client du socle**.

Lu dans son code (`modules/authentication/oidc`) :

- un compte inconnu est **créé** à la première connexion, sauf si son
  domaine manque à `OVERLEAF_OIDC_ALLOWED_EMAIL_DOMAINS` ; un compte connu
  se **lie par l'adresse**. Le fork ne filtre ni par groupe ni par rôle ;
- l'administrateur se lit d'une revendication
  (`OVERLEAF_OIDC_IS_ADMIN_FIELD` / `_VALUE`).

D'où la règle d'entrée, qui garde celle de 0.07 (les `tutor`, et eux
seuls) : **le socle ne délivre de code à l'atelier qu'aux comptes `tutor`**,
et l'atelier ne crée aucun compte — ses comptes restent posés par
`scripts/atelier-comptes.sh`. Deux barrières, chacune suffisante.

### 6.1 Côté socle (lot 8, éprouvé sur l'essai)

- **le client** : `scripts/identite-poser-client.ts --admin <IDENTITE_ADMINS>
  --nom atelier --retour https://tex.mpstar.ma/oidc/login/callback
  --sans-pkce`. `passport-openidconnect` 0.1.2, dans le fork de l'atelier, ne
  sait pas le PKCE ; le client est confidentiel (secret) et son retour fixé ;
- **la réserve** : `IDENTITE_CLIENTS_RESERVES=<client_id>:tutor` — le socle
  refuse l'autorisation (403) à qui ne porte pas le rôle, lu dans Stalwart ;
- **l'enregistrement des clients** n'est permis qu'aux adresses de
  `IDENTITE_ADMINS` : sans cette règle, tout compte connecté le pouvait.

Constaté sur l'essai : parcours d'autorisation complet (connexion du socle,
code, jetons, `userinfo` : nom et adresse), session unique au second passage,
403 pour un compte sans le rôle, et le même parcours sans PKCE.

### 6.2 Côté atelier, au basculement (`/opt/atelier/.env`, sous `deploy`)

```
EXTERNAL_AUTH=oidc
OVERLEAF_OIDC_PROVIDER_ID=oidc
OVERLEAF_OIDC_PROVIDER_NAME=AZcpge
OVERLEAF_OIDC_ISSUER=https://az.mpstar.ma/api/identite
OVERLEAF_OIDC_AUTHORIZATION_URL=https://az.mpstar.ma/api/identite/oauth2/authorize
OVERLEAF_OIDC_TOKEN_URL=https://az.mpstar.ma/api/identite/oauth2/token
OVERLEAF_OIDC_USER_INFO_URL=https://az.mpstar.ma/api/identite/oauth2/userinfo
OVERLEAF_OIDC_CLIENT_ID=…      # le coffre
OVERLEAF_OIDC_CLIENT_SECRET=…
OVERLEAF_OIDC_SCOPE=openid profile email
OVERLEAF_OIDC_USER_ID_FIELD=sub
OVERLEAF_OIDC_ALLOWED_EMAIL_DOMAINS=aucun.invalid   # l'atelier ne crée aucun compte
OVERLEAF_ENABLE_REGISTRATION_PAGE=false
```

Un compte de l'atelier se lie par l'adresse au premier passage (code du
fork) ; les identifiants du courtier qu'il porte encore sont remplacés.
Retour arrière : `EXTERNAL_AUTH=none`, conteneur recréé.

## 7. Les régressions à prévenir

On a monté Stalwart en v0.16.24 **pour les notifications** (0.04.3) : elles
ne se perdent pas. Inventaire de tout ce qui suppose aujourd'hui que
Stalwart vérifie un mot de passe, relevé dans le code le 1ᵉʳ oct.

### 7.1 La chaîne des notifications

Un téléphone sonne quand **un courrier arrive** dans une boîte abonnée :

1. le SIS expédie un avis par JMAP (`lib/sis/courrier.ts`) — au nom de qui
   agit, ou de `sisadmin@` pour les rappels de 19 h et de l'appel (cron) ;
2. Stalwart livre, puis pousse l'`EmailDelivery` à l'abonnement
   (`PushSubscription`, **rangé dans le compte**) ;
3. le relais (`relai-push`) réveille le téléphone ;
4. le service worker lit l'aperçu (`/api/push/preview`), qui s'adresse à
   Stalwart avec les identifiants de la session du socle.

| maillon | ce qui casserait | ce qui le garde |
| --- | --- | --- |
| l'abonnement | un compte **recréé** au basculement perd ses abonnements | le basculement garde l'id de chaque compte — à prouver (§ 7.4) |
| la livraison | un compte inconnu de Stalwart ne reçoit rien | les comptes restent créés par le SIS ; aucun n'attend sa première connexion |
| l'expédition par cron | `sisadmin@` entre par mot de passe : refusé après le basculement | une identité machine décidée au lot 0 (§ 7.3) |
| l'aperçu | la session du socle porte un en-tête Basic, inutilisable | la session porte de quoi obtenir un jeton frais ; le socle, fournisseur, le délivre |
| l'activation | l'abonnement se crée par JMAP depuis le navigateur | il passe par le relais JMAP du socle (lot 4) ; le relais de notifications ne change pas |

Recette dédiée : un abonnement posé **avant** le basculement sonne
**après**, sans réactivation.

### 7.2 Tout ce qui porte un en-tête Basic

- **la session du socle** : un cookie porte l'en-tête Basic de qui est
  connecté ; toutes les routes « au nom de qui agit » s'en servent — SIS,
  LMS, CalDAV (`/api/caldav`), WebDAV (`/api/webdav`), l'aperçu ;
- **le navigateur** : le client JMAP du webmail parle à Stalwart en direct,
  Basic compris — et c'est là qu'échoue la connexion depuis la v0.16.24 ;
- **les crons** : `rappeler-l-appel`, `rappeler-le-cahier`, sous
  `sisadmin@` ;
- **les scripts d'exploitation** : `partager-les-calendriers`,
  `atelier-comptes`, `basculer-roles`, `veiller-sur-stalwart`, les recettes
  (comptes jetables créés et détruits par `sisadmin@`) ;
- **`stalwart-cli`**, sous `admin@mpstar.ma`, et le secours
  la porte de secours (l'environnement de Stalwart) ;
- **l'invitation** (`lib/sis/invitation.ts`) pose une credential `Password`
  dans Stalwart : elle changera de nature, pas de canal — elle part déjà
  sur l'adresse personnelle (`personnes.mail_secondaire`, 230 personnes sur
  231).

### 7.3 À décider au lot 0 : l'identité des machines

Les crons et les scripts agissent sans personne derrière. Aujourd'hui sous
le mot de passe de `sisadmin@`. `FOUNDATIONS.md` dit : **aucun compte de
service**. Trois voies :

1. le socle, fournisseur, délivre un jeton court au nom de `sisadmin@` à
   un script qui le demande depuis la machine — `sisadmin@` reste un compte
   du centre, rien de nouveau n'est créé ;
2. un mot de passe d'application ou une clé d'API Stalwart pour
   `sisadmin@`, si l'annuaire OIDC les accepte encore (§ 7.4) ;
3. les crons deviennent des tâches du socle, qui agit au nom de
   `sisadmin@` par la voie 1.

### 7.4 Ce que la documentation de Stalwart ne dit pas — tranché (lot 2)

La page de l'annuaire OIDC était muette sur quatre points. **Tranchés le
1ᵉʳ oct. sur un Stalwart v0.16.24 jetable** (`stalwart-essai`, données
fictives, réseau `essai-015`), annuaire interne puis annuaire OIDC d'un
émetteur minimal :

| question | réponse constatée |
| --- | --- |
| 1. un compte existant, au premier jeton à son nom | **le même** : même id (`e → e`), la boîte témoin là, **l'abonnement de notifications là** (`b` avant et après) |
| 2. ses rôles | **gardés** : superStaff agit avec son jeton (`x:Account/set` sur un autre compte) |
| 3. qui entre encore par mot de passe | **le seul admin de secours** (la porte de secours) ; `admin@` et tous les comptes rendent 401 |
| 4. JMAP et `EventSource` par porteur | **oui**, 200 l'un et l'autre ; un jeton d'une autre audience : 401 |

Et trois constats qui règlent la suite :

- **le basculement exige un redémarrage** de Stalwart : `directoryId` posé,
  rien ne change avant ;
- **un inconnu porteur d'un jeton est créé** (`carol`) : le socle ne délivre
  donc jamais de jeton pour un compte que l'inscription n'a pas créé ;
- **`claimName` réécrit le nom complet** du compte à chaque jeton : le socle
  y met le nom de l'annuaire du SIS, ou on ne le déclare pas ;
- **`stalwart-cli`** passera par l'admin de secours après le basculement
  (`AGENTS.md` à reprendre au lot du basculement).

### 7.5 Ce qui ne bouge pas

Le relais `relai-push`, sa politique, les cartes du service worker, les
liens des avis (`X-Azcpge-Lien`), la livraison du courrier entrant.

## 8. Les lots

| lot | ce qui se montre |
| --- | --- |
| 0 — la décision | `FOUNDATIONS.md` réécrit au § 1, approuvé par Sadik |
| 1 — la documentation | Better Auth 1.7.7 et l'annuaire OIDC de Stalwart v0.16.24, lus ; les écarts au plan consignés |
| 2 — le Stalwart jetable | les quatre réponses du § 7.4, sur une copie des données ; le plan revu avec elles |
| 3 — Better Auth posé | tables, comptes du centre, connexion par mot de passe et TOTP — sur le dev, Stalwart encore à l'annuaire interne |
| 4 — le relais JMAP | le navigateur ne parle plus qu'au socle ; le courrier, le calendrier, les fichiers passent par lui |
| 5 — le socle fournisseur | OIDC publié (clés, découverte) ; un jeton pour Stalwart, éprouvé sur un Stalwart jetable avant le vrai |
| 6 — les invitations | lien à usage unique : mot de passe ou Google |
| 7 — les tâches du socle | les rappels de cron agissent au nom de `sisadmin@` par un jeton que le socle se délivre (§ 7.3, voie 3) |
| 8 — l'atelier | client OIDC du socle, réservé aux `tutor` ; la page de connexion locale fermée |
| 9 — les rôles dans le socle | Better Auth (greffon `admin`) porte les rôles ; le SIS les lit chez lui ; les appartenances reprises de Stalwart (§ 14) |
| 10 — la projection des rôles | le socle recopie ses rôles sur le compte Stalwart, à sens unique, à chaque jeton signé ; les ~50 appels d'administration restent tels quels (§ 14.4) |
| 11 — les mots de passe d'application | l'onglet *Sécurité* les crée et les révoque : un client de courrier classique, à côté du socle |
| 12 — le contrôle des connexions | bannissement par adresse dans Better Auth (seuils de Stalwart), `sondes.conf` sur l'hôte du socle |
| 13 — Google | lié depuis les réglages et l'invitation — en attente (Sadik) |
| 14 — le basculement | § 12, augmenté : Stalwart derrière nginx et `useXForwarded`, son adresse libérée, ses rôles maison retirés |
| 15 — les invitations envoyées | à tous les comptes |
| 16 — recette | téléphone et poste ; une notification posée avant le basculement qui sonne après ; les rappels ; un client IMAP par mot de passe d'application ; **les navigateurs de Sadik qui échouaient, plusieurs jours, après inactivité** |

## 9. Questions ouvertes

1. **La personne sans adresse personnelle** (1 sur 231) : un lien remis en
   main propre ?

## 10. Tranché (Sadik, 1ᵉʳ oct.)

1. Le § 1 est approuvé : `FOUNDATIONS.md` réécrit en conséquence.
2. L'identité des machines (§ 7.3) : **voie 3** — les crons deviennent des
   tâches du socle, qui agit au nom de `sisadmin@` par un jeton qu'il se
   délivre ; aucun compte nouveau.
3. Pas d'Apple ; les clés d'accès pour l'iPhone.
4. Tous les mots de passe réinitialisés, une invitation pour chacun.
5. L'essai se fait sur une **pile d'essai** sur cette machine (Stalwart
   jetable, base d'essai, socle d'essai), jamais contre la production :
   l'environnement de 0.10.2 n'existe pas encore.

## 11. La pile d'essai

| pièce | ce qu'elle est |
| --- | --- |
| `socle-essai` | l'image `azcpge:essai`, `127.0.0.1:3096`, `IDENTITE=socle`, servie par `essai.mpstar.ma` |
| `stalwart-essai` | Stalwart v0.16.24 jetable, domaine `essai.test`, annuaire OIDC du socle d'essai |
| `essai015` | une base du moteur `sis-db`, migrée jusqu'à 0089, sans données du centre |
| réseau `essai-015` | le socle d'essai et son Stalwart ; `oidc-essai`, l'émetteur du lot 2 |
| le coffre | l'environnement du socle d'essai — aucun secret de production |

Tout s'efface au retour de 0.15 : conteneurs, volume `stalwart-essai-donnees`,
base `essai015`, réseau, hôte nginx, l'environnement de l'essai.

### 11.1 Recette de l'agent (2 oct., `essai.mpstar.ma`)

Compte fictif `alice@essai.test` (superStaff dans le Stalwart jetable).

| contrôle | téléphone | poste |
| --- | --- | --- |
| mauvais mot de passe refusé à l'écran | ✓ | ✓ |
| connexion par mot de passe, adresse sans domaine → la fiche | ✓ | ✓ |
| le courrier passe par le relais : 22 requêtes `/jmap`, aucune vers Stalwart | ✓ | ✓ |
| la session tient au rechargement | ✓ | ✓ |
| l'onglet *Sécurité* est celui du socle, rien ne déborde | ✓ | ✓ |
| TOTP activé, puis connexion mot de passe + code | — | ✓ |
| clé d'accès ajoutée (authentificateur virtuel), puis connexion par elle | — | ✓ |

Hors champ : Google (aucun client OAuth encore), les notifications par le
relais du socle d'essai.

## 12. Le basculement, pas à pas (lot 10)

**Sur le « go » de Sadik seulement.** Chaque étape se vérifie avant la
suivante ; la migration et le déploiement ne passent jamais ensemble
(`AGENTS.md`).

1. **Sauvegardes** : la base SIS (`scripts/sauvegarder-sis.sh`), les données
   de Stalwart (`/opt/mail/data`, comme au 0.04.3), `/opt/secrets`.
2. **Le code** — déjà tolérant : sans `IDENTITE`, rien ne change.
   `scripts/bascule.sh`, seul.
3. **La migration 0089** (additive), seule : `migrer-sis.mjs --appliquer`.
4. **Le réseau** : `docker-compose.deploy.yml` — le socle rejoint
   `mail_default` (externe) **à une adresse fixe** (`ipv4_address`), pour
   joindre `http://stalwart:8080`.
4 bis. **Stalwart voit qui se connecte** : `Http.useXForwarded = true`
   (§ 13.3). **Seulement si** son HTTP n'est plus joignable que du socle et
   de nginx — sinon un client choisirait l'adresse qu'il annonce (0.05).
5. **L'environnement** (le coffre) :
   ```
   IDENTITE=socle
   IDENTITE_URL=https://az.mpstar.ma
   IDENTITE_SECRET=…                 # tiré au sort, 40 caractères
   STALWART_INTERNE=http://stalwart:8080
   JMAP_SERVER_URL=https://az.mpstar.ma
   IDENTITE_ADMINS=sisadmin@mpstar.ma
   IDENTITE_CLIENTS_RESERVES=<client de l'atelier>:tutor
   TACHES_SECRET=…
   TACHES_COMPTE=sisadmin@mpstar.ma
   ```
6. **`scripts/bascule.sh`** — le socle atteste ; Stalwart, lui, accepte
   encore les mots de passe : rien n'est coupé.
7. **Le compte de `sisadmin@`** dans l'identité du socle
   (`identite-poser-compte.ts`), puis **le client de l'atelier**
   (`identite-poser-client.ts --sans-pkce`).
8. **Stalwart** : l'annuaire OIDC (`issuerUrl`
   `https://az.mpstar.ma/api/identite`, `claimUsername`
   `preferred_username`, `usernameDomain` `mpstar.ma`, `requireAudience`
   `stalwart`, `requireScopes` `openid`, `email`, **sans** `claimName`),
   `Authentication.directoryId`, **redémarrage**. Vérifier : la session JMAP
   par porteur, un compte connu garde son id, l'admin de secours entre.
9. **La crontab** : `tache-du-socle.sh` à la place des `rappeler-*.sh`.
10. **L'atelier** : § 6.2.
11. **`AGENTS.md`** : Stalwart n'est plus l'autorité des mots de passe ;
    `stalwart-cli` passe par l'admin de secours.
12. **Les invitations** (lot 11) : à chacun, sur son adresse personnelle.

**Retour arrière** (avant les invitations, il ne coûte rien) :
`Authentication.directoryId` à `null` et redémarrage de Stalwart ;
`IDENTITE` retirée et `scripts/bascule.sh rollback` ; la crontab d'avant ;
`EXTERNAL_AUTH=none` à l'atelier. Après les invitations, les mots de passe
choisis vivent dans le socle seul : le retour arrière renverrait chacun à
son ancien mot de passe Stalwart.

## 13. Deux questions de Sadik (2 oct.)

### 13.1 D'où le SIS tire-t-il ses rôles ?

**De Stalwart, toujours.** Le socle atteste *qui* l'on est ; les rôles
(`staff`, `superStaff`, `admin`, `tutor`, `eleve`) restent des rôles
Stalwart, et le SIS les lit comme avant (`lib/sis/roles.ts`) — avec le jeton
signé par le socle au lieu d'un en-tête Basic. Éprouvé sur l'essai : le
compte de Sadik y est `superStaff`, le SIS et le LMS s'ouvrent. La réserve de
l'atelier (`tutor`) lit le même rôle au même endroit.

Conséquence : deux autorités — l'identité dans le socle, les droits dans
Stalwart. Les rôles s'administrent où ils s'administraient (CLI, JMAP,
`basculer-roles.mjs`) ; un Stalwart arrêté ferme le SIS, comme aujourd'hui.
**À trancher** : les garder ainsi, ou les faire entrer dans le socle par un
chantier à part.

### 13.2 Stalwart derrière le socle : le bannissement revient-il ?

**Oui, sans précaution — constaté sur l'essai.** Le courrier du navigateur
passe désormais par le relais ; Stalwart ne voit qu'**une** adresse, celle
du socle. C'est la situation des incidents de septembre.

| essai sur le Stalwart jetable | résultat |
| --- | --- |
| robot sans session, 40 sondes `.php` par le relais | rien n'atteint Stalwart (le socle répond 401) |
| 110 jetons faux par le relais | pas de bannissement |
| **un compte connecté**, 40 × `/jmap/wp-login.php` | **le socle banni ; plus personne n'a de courrier** |
| le même, l'adresse du socle en `AllowedIp` | pas de bannissement, courrier intact ; une autre adresse qui sonde est toujours bannie |

Deux gardes, posées l'une et l'autre :

1. **le relais ne transmet que les chemins de JMAP** (session, API,
   téléchargement, téléversement, flux) — fait, éprouvé (404) ;
2. **l'adresse du socle en `AllowedIp`** — indispensable : le chemin de
   téléchargement porte le nom d'une pièce jointe, choisi par l'expéditeur.

Ce que Stalwart garde : son bannissement sur ses propres portes (IMAP, SMTP,
`mail.mpstar.ma`). Ce qu'il perd : le bannissement *par utilisateur* sur le
courrier web — sans objet, il n'y reçoit plus que des jetons signés,
qu'on ne devine pas ; la force brute se joue désormais à la connexion du
socle, limitée par adresse réelle (`X-Real-IP`).

**Appris en passant** : effacer un `BlockedIp` ne lève pas le bannissement
en mémoire ; il faut redémarrer Stalwart.

### 13.3 La solution : `useXForwarded`, éprouvé sur v0.16.24 (2 oct.)

0.05 avait conclu que `X-Forwarded-For` ne changeait pas l'attribution des
bannissements ; ses sondes n'atteignaient pas le bannissement (renvoi 302),
et ce qu'il observait, ce sont les **journaux**, qui montrent bien le
mandataire. La discussion amont 2806 le précise : seuls les événements
d'authentification journalisés gardent l'adresse TCP ; le bannissement et la
limite de débit suivent l'en-tête.

| essai sur le Stalwart jetable, `useXForwarded = true` | résultat |
| --- | --- |
| 40 sondes, `X-Forwarded-For: 203.0.113.7` | **203.0.113.7 banni**, le socle non ; les autres passent |
| par le relais, un compte connecté, 40 téléchargements `rapport.php` | **l'adresse réelle du client** (posée par nginx) bannie ; le socle et les autres intacts |
| protocole PROXY sur l'écouteur interne (pour mémoire) | personne banni : le mandataire est exempté |

Le relais pose `X-Forwarded-For` depuis `X-Real-IP` (nginx), jamais depuis
ce que le client envoie. La liste blanche (`AllowedIp`) devient inutile.

**La condition** : qu'aucun client n'atteigne le HTTP de Stalwart sans
passer par nginx ou le socle — `useXForwarded` croit l'en-tête de quiconque.
D'où, au basculement, **Stalwart derrière nginx et l'adresse
`84.247.132.33` libérée** pour le HTTPS ; s'il faut garder
`mail.mpstar.ma` en HTTP, nginx y **écrase** l'en-tête
(`proxy_set_header X-Forwarded-For $remote_addr`) au lieu de l'allonger.
IMAP et SMTP restent en direct : ils voient les vraies adresses, et
**l'anti-spam, qui filtre le SMTP entrant (port 25, direct), n'est touché
par rien de ce chantier.**

## 14. Stalwart, serveur de courrier et rien d'autre (Sadik, 2 oct.)

Après les questions du § 13, Sadik retient l'architecture et la complète :

1. **les rôles sortent de Stalwart** et deviennent la responsabilité du
   socle — plus homogène : le socle atteste *qui* l'on est et *ce qu'on peut* ;
2. **Stalwart ne connaît que les comptes individuels et les groupes** ; il
   reste joignable par un client de courrier classique, à côté du socle ;
3. **les rôles dans Better Auth**, pour toucher peu au code du socle.

### 14.1 Ce qui a été vérifié

| hypothèse | constat |
| --- | --- |
| Better Auth 1.7.7 sait les rôles | greffon `admin` : champ `role` par compte, plusieurs rôles, `setRole`, contrôle d'accès (`ac`, `roles`) |
| un client classique entre encore, sous l'annuaire OIDC | **oui, par mot de passe d'application** — créé par le compte avec le jeton du socle (`x:AppPassword/set`), il ouvre la session (200) ; le mot de passe du socle, non (401). Éprouvé sur JMAP ; IMAP à confirmer au lot 11 |
| le code du socle bouge peu | le RBAC d'écran (`rbac_ecrans`) est déjà chez nous, indexé par **nom** de rôle ; seule change la source du nom (`lib/sis/roles.ts`) |
| ce qui bouge vraiment | **~50 appels** aux objets d'administration de Stalwart (comptes, domaines, partages) se font aujourd'hui avec les permissions `sys*` de qui agit. Sans rôles dans Stalwart, ils passent sous `sisadmin@`, **après** que le socle a vérifié le rôle — le lot 10 |

### 14.2 Le greffon `organization` : non

Il porte des organisations, des membres, des équipes et des rôles **par
organisation**. Le centre a déjà ses ensembles — la classe, la cohorte, la
série (`FOUNDATIONS.md`, vocabulaire) — dans la base du SIS ; les recopier en
organisations ferait deux vérités. Les rôles du centre sont globaux : le
greffon `admin` suffit.

### 14.3 Ce que Stalwart garde

Les comptes et les groupes ; le rôle intégré `User` pour tous, l'administrateur
pour `sisadmin@` seul (la main du socle) et l'admin de secours ; ses
bannissements sur ses propres portes ; l'anti-spam. Les rôles maison
(`staff`, `superStaff`, `admin`, `tutor`, `eleve`) se retirent au
basculement, après la reprise des appartenances dans Better Auth.

### 14.4 Projeter les rôles du socle dans Stalwart (Sadik, 2 oct.)

La question : garder les rôles Stalwart **comme reflet** de ceux du socle,
sans divergence possible.

**Par les groupes du jeton (`claimGroups`) — éprouvé, ne suffit pas.** Sur le
Stalwart jetable, un jeton portant `groups: ["role-staff"]` :

| constat | résultat |
| --- | --- |
| l'appartenance au groupe suit le jeton | **oui, dans les deux sens** : posée avec le rôle, **retirée** quand il disparaît |
| un rôle posé **sur le groupe** passe à ses membres | **non** |
| des permissions posées **sur le groupe** passent à ses membres | **non** |
| témoin : le même rôle posé **sur le compte** | accordé |

L'appartenance se synchronise, mais elle ne porte aucun droit.

**Par projection à sens unique — proposé.** Le socle est la seule source ;
Stalwart en est le reflet, écrit par le seul socle :

- à **chaque jeton signé** pour un compte, le socle compare ses rôles à ceux
  qu'il a recopiés la dernière fois (gardés dans Better Auth) et, s'ils
  diffèrent, réécrit `roles` sur le compte Stalwart, sous `sisadmin@`. Tout
  accès à Stalwart passe par un jeton du socle : aucun ne s'exerce sur un
  reflet périmé au-delà de la vie d'un jeton (15 min) ;
- un changement de rôle dans le socle projette **aussitôt** ;
- une tâche du socle **réconcilie** chaque nuit tous les comptes — elle
  rattrape une écriture qui aurait échoué, ou une retouche faite à la main
  dans Stalwart ;
- **seul `sisadmin@` écrit les rôles** dans Stalwart ; aucun autre compte
  n'a `sysAccountUpdate` sur ce champ.

Avantage décisif : les ~50 appels d'administration (comptes, domaines,
partages) **restent tels quels**, avec les permissions de qui agit — le code
du socle ne change presque pas, ce que visait le point 3 de Sadik. Stalwart
garde ses rôles maison, mais comme une **copie** que personne d'autre
n'écrit.
