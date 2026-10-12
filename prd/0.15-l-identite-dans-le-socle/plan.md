# 0.15 — L'identité dans le socle

Sadik, 1ᵉʳ oct. 2026 : **on sort l'authentification de Stalwart.** Stalwart
n'est pas fait pour assurer l'identification d'autres applications ; il a sa
propre logique, que justifient ses exigences de sécurité, et chacune de ses
montées peut la changer sous nos pieds. Depuis la montée en v0.16.24, la
connexion au socle échoue sur les navigateurs déjà venus ; la cause la plus
probable — Stalwart ferme une connexion inactive au bout de 30 s sans
l'annoncer — **n'est pas prouvée** (journal). Seule la recette du lot 16 dira
si le chantier la lève.

Sadik, 2 oct. : **les rôles sortent aussi de Stalwart.** Le socle atteste qui
l'on est et ce qu'on peut ; Stalwart redevient un serveur de courrier, qui
reste ouvert aux clients classiques.

Version finale du plan, 2 oct. ; l'histoire des choix est au journal.

## 1. L'arbitrage (lot 0, `FOUNDATIONS.md`)

- **Le socle atteste** : comptes, mots de passe, TOTP, clés d'accès, comptes
  Google liés — par Better Auth, sur la base du SIS (schéma `identite`).
- **Le socle porte les rôles** (`eleve`, `tutor`, `staff`, `superStaff`,
  `admin`) : le SIS les lit chez lui, le RBAC d'écran (`rbac_ecrans`) ne
  change pas.
- **Le socle est le fournisseur d'identité (OIDC)** : Stalwart et l'atelier
  sont ses clients ; Stalwart vérifie hors ligne un jeton signé par le socle.
- **Le navigateur ne parle qu'au socle** : le courrier passe par son relais
  JMAP.
- **Stalwart garde les comptes, les groupes, et une copie des rôles** que le
  socle seul écrit (§ 6).
- **Un client de courrier classique entre par mot de passe d'application**,
  créé par le compte dans le socle — la seule autre porte de Stalwart.
- **Les machines agissent au nom de `sisadmin@`** par un jeton que le socle
  se délivre ; aucun compte de service.

## 2. Les briques

**Better Auth 1.7.7** (`better-auth`, `@better-auth/oauth-provider`,
`@better-auth/passkey`), dans le fork. Retenue contre Authentik
(surdimensionné, les rôles derrière un abonnement), Keycloak et Zitadel (un
serveur de plus), Auth.js (ni TOTP ni fournisseur OIDC), une solution maison
(Google, les clés d'accès et la sécurité à refaire). La documentation du site
décrit la dernière version : les options se vérifient dans les types posés.

| greffon | usage |
| --- | --- |
| `emailAndPassword` | sans inscription ; minimum 10 caractères ; une réinitialisation ferme les sessions |
| `twoFactor` | TOTP, codes de secours |
| `@better-auth/passkey` | clés d'accès (Face ID, Touch ID) |
| `jwt` | clés RS256 publiées ; le jeton de Stalwart, signé par le socle |
| `@better-auth/oauth-provider` | le fournisseur OIDC de l'atelier |
| `admin` | les rôles (lot 9) |
| `organization` | **non** : il dédoublerait classes et cohortes, qui vivent dans le SIS |

**Stalwart v0.16.24**, annuaire OIDC. Constaté sur un Stalwart jetable
(lot 2, § 10) :

| question | réponse |
| --- | --- |
| un compte existant, au premier jeton | **le même** : même id, mêmes boîtes, **mêmes abonnements de notifications** |
| ses rôles | gardés |
| qui entre encore par mot de passe | l'admin de secours, et **les mots de passe d'application** ; le mot de passe d'un compte, non |
| JMAP et `EventSource` par jeton | oui ; un jeton d'une autre audience : refusé |
| prise d'effet | au **redémarrage** de Stalwart |
| un porteur inconnu | **un compte est créé** : le socle ne signe que pour un compte inscrit |
| `claimName` | réécrit le nom complet à chaque jeton : non déclaré |

## 3. Les mots de passe et les entrées

- **Tous réinitialisés, une invitation pour chacun** (Sadik) : la plateforme
  n'est pas en production. L'invitation part de la boîte de qui invite vers
  l'adresse personnelle (`personnes.mail_secondaire`) et porte un **lien à
  usage unique, sept jours**.
- **Google** (Android, Chrome) se **lie** à un compte existant, jamais par
  l'adresse, jamais à la création. En attente (Sadik).
- **Clés d'accès** pour l'iPhone ; **pas d'Apple** (compte développeur
  payant, refusé).
- **Mots de passe d'application** : pour IMAP et SMTP, créés depuis l'onglet
  *Sécurité*, limités au courrier.

## 4. Le relais JMAP et la vue de Stalwart

Le navigateur appelle `az.mpstar.ma/jmap…` ; le socle relaie vers
`http://stalwart:8080` avec le jeton de qui agit.

- **seuls les chemins de JMAP passent** (session, API, téléchargement,
  téléversement, flux) ;
- **le relais refuse l'écriture des rôles** (`x:Account/set` portant
  `roles`, `x:Role/*`) : Stalwart accorde ses permissions par objet, non par
  champ, et un `superStaff`, qui a `sysAccountUpdate` pour créer des comptes,
  pourrait sinon réécrire la copie (§ 6) ;
- **Stalwart voit qui se connecte** : le relais pose `X-Forwarded-For` depuis
  `X-Real-IP` (nginx), et `Http.useXForwarded = true`. Éprouvé : un client
  qui sonde est banni à son adresse réelle, le socle et les autres intacts.
  `useXForwarded` croit l'en-tête de quiconque : **le HTTP de Stalwart ne doit
  plus être joignable que par nginx et le socle** — Stalwart revient derrière
  nginx, l'adresse `84.247.132.33` se libère. IMAP et SMTP restent en direct,
  **l'anti-spam (SMTP entrant) n'est touché par rien**.

Trois chemins essayés et écartés : l'`AllowedIp` du socle (aveugle),
le protocole PROXY (le mandataire est exempté, personne n'est banni), et
les groupes du jeton pour porter les rôles (§ 6).

## 5. Le contrôle des connexions

À la connexion du socle, par l'adresse réelle (`X-Real-IP`) :

- limite par adresse sur la connexion et le TOTP (30 par minute), **stockée
  en base** pour survivre aux redémarrages ;
- **bannissement par adresse** aux seuils de Stalwart (100 échecs par jour →
  un jour), écrit dans le socle — Better Auth n'a pas de bannissement par
  adresse en greffon ;
- `sondes.conf` (le filtre de nginx contre les robots) sur l'hôte du socle.

## 6. Les rôles : le socle les porte, Stalwart en garde une copie

- **Source** : le greffon `admin` de Better Auth (un ou plusieurs rôles par
  compte). Le SIS (`lib/sis/roles.ts`) et la réserve de l'atelier les lisent
  là ; `rbac_ecrans` ne change pas.
- **Copie dans Stalwart, à sens unique**, par le JMAP d'administration
  (`x:Account/set` sur `roles`, sous `sisadmin@`) — le même appel que
  `lib/sis/poussee.ts` et `basculer-roles.mjs` font déjà ; aucun script chez
  Stalwart :
  - à **chaque jeton signé**, si les rôles diffèrent de la dernière copie
    (gardée dans Better Auth) ;
  - **aussitôt** qu'un rôle change dans le socle ;
  - **chaque nuit**, une tâche du socle réconcilie tous les comptes.
- **Personne d'autre n'écrit la copie** : le relais refuse ces écritures (§ 4),
  `poussee.ts` et `basculer-roles.mjs` écrivent dans le socle, qui projette.
- **Pourquoi une copie** : les ~50 appels d'administration du socle (comptes,
  domaines, partages) gardent les permissions de qui agit et ne changent pas.
- **Écarté, éprouvé** : les groupes du jeton (`claimGroups`). L'appartenance
  suit le jeton dans les deux sens, mais ni les rôles ni les permissions d'un
  groupe ne passent à ses membres.

## 7. L'atelier, second client

Le fork posé (`yu-i-i/overleaf-cep`, commit `32c6e48`) a un module OIDC ; il
crée un compte inconnu et lie un compte connu par l'adresse, sans filtre de
rôle. D'où deux barrières : **le socle refuse l'autorisation (403) à qui
n'est pas `tutor`** (`IDENTITE_CLIENTS_RESERVES`), et **l'atelier ne crée
aucun compte** (`OVERLEAF_OIDC_ALLOWED_EMAIL_DOMAINS=aucun.invalid`).

Le client : `scripts/identite-poser-client.ts --admin <IDENTITE_ADMINS> --nom
atelier --retour https://tex.mpstar.ma/oidc/login/callback --sans-pkce`
(`passport-openidconnect` 0.1.2 ne sait pas le PKCE ; client confidentiel,
retour fixé). Seuls les comptes de `IDENTITE_ADMINS` enregistrent un client.

Côté atelier (`/opt/atelier/.env`, sous `deploy`) :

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
OVERLEAF_OIDC_USER_ID_FIELD=id     # passport range `sub` dans `id` (incident du 12 oct.)
OVERLEAF_OIDC_ALLOWED_EMAIL_DOMAINS=aucun.invalid
OVERLEAF_ENABLE_REGISTRATION_PAGE=false
```

## 8. Les notifications — ce qui les garde

La raison de la montée en v0.16.24 (0.04.3) ; elles ne se perdent pas.

| maillon | garde |
| --- | --- |
| l'abonnement vit dans le compte | le compte garde son id au basculement (lot 2) |
| la livraison | les comptes naissent de l'inscription |
| l'activation, depuis le navigateur | par le relais du socle |
| l'aperçu, onglet fermé | le socle signe un jeton depuis sa session (éprouvé : expéditeur et sujet) |
| les rappels du cron | tâches du socle au nom de `sisadmin@` (lot 7) |
| le relais `relai-push`, le service worker, les liens des avis | inchangés |

## 9. Les lots

| lot | ce qui se montre | état |
| --- | --- | --- |
| 0 — la décision | `FOUNDATIONS.md` réécrit | livré |
| 1 — la documentation | Better Auth 1.7.7 et l'annuaire OIDC lus dans la version posée | livré |
| 2 — le Stalwart jetable | les réponses du § 2 | livré |
| 3 — Better Auth posé | connexion (mot de passe, TOTP, clé d'accès), onglet *Sécurité* du socle, jeton de Stalwart | livré |
| 4 — le relais JMAP | chemins de JMAP seuls, `X-Forwarded-For` ; **refus des écritures de rôles** | livré ; refus à poser |
| 5 — le socle fournisseur | OIDC publié, jetons vérifiés par Stalwart | livré |
| 6 — les invitations | lien à usage unique, sept jours | livré |
| 7 — les tâches du socle | rappels au nom de `sisadmin@`, route réservée à la machine | livré |
| 8 — l'atelier | client OIDC réservé aux `tutor` | livré (côté socle) |
| 9 — les rôles dans le socle | greffon `admin` (migration 0090) ; `lib/sis/roles.ts` et la réserve de l'atelier lisent le socle ; `poussee.ts` écrit le socle ; `scripts/identite-roles.ts` reprend et pose (`basculer-roles.mjs` retiré de l'usage) | livré ; reprise de la production au basculement |
| 10 — la copie des rôles | à chaque jeton, à chaque changement, chaque nuit (`tache-du-socle.sh roles`, migration 0091) | livré ; la tâche de nuit en crontab au basculement |
| 11 — les mots de passe d'application | dans l'onglet *Sécurité* du socle ; IMAP éprouvé ; créés par le relais sans aucune permission `sys*` | livré |
| 12 — le contrôle des connexions | § 5 ; migration 0092 | livré ; `sondes.conf` devant le socle à l'étape 8 |
| 13 — Google | § 3 | en attente (Sadik) |
| 14 — le basculement | § 11 ; option 2 de Sadik : basculer, seuls les comptes déjà actifs le restent | **fait le 2 oct., 16 h 13** ; restent les invitations des sept, par Sadik |
| 15 — les invitations envoyées | à tous | à faire |
| 16 — recette | § 12 | à faire |

## 10. La pile d'essai

| pièce | ce qu'elle est |
| --- | --- |
| `socle-essai` | image `azcpge:essai`, `127.0.0.1:3096`, servie par `essai.mpstar.ma` |
| `stalwart-essai` | Stalwart v0.16.24 jetable, domaine `essai.test`, annuaire OIDC du socle d'essai, rôles copiés de la production |
| `essai015` | base du moteur `sis-db`, migrée jusqu'à 0089, sans données du centre |
| réseau `essai-015` | le socle d'essai, son Stalwart, `oidc-essai` (émetteur minimal du lot 2) |
| le coffre | l'environnement du socle d'essai |

Tout s'efface après le lot 16 : conteneurs, volume `stalwart-essai-donnees`,
base `essai015`, réseau, hôte nginx `essai.mpstar.ma`, l'environnement de l'essai.

## 11. Le basculement, pas à pas (lot 14)

**Sur le « go » de Sadik.** Chaque étape se vérifie avant la suivante ; une
migration ne passe jamais avec un déploiement.

1. **Sauvegardes** : base SIS (`scripts/sauvegarder-sis.sh`), `/opt/mail/data`,
   `/opt/secrets`.
2. **Le code**, tolérant (sans `IDENTITE`, rien ne change) : `scripts/bascule.sh`.
3. **Les migrations** additives (0089, et celles des lots 9 à 12), seules.
4. **Le réseau** : le socle rejoint `mail_default` (externe), pour joindre
   `http://stalwart:8080`.
5. **L'environnement** (le coffre) :
   ```
   IDENTITE=socle
   IDENTITE_URL=https://az.mpstar.ma
   IDENTITE_SECRET=…
   STALWART_INTERNE=http://stalwart:8080
   JMAP_SERVER_URL=https://az.mpstar.ma
   IDENTITE_ADMINS=sisadmin@mpstar.ma
   IDENTITE_CLIENTS_RESERVES=<client de l'atelier>:tutor
   TACHES_SECRET=…
   TACHES_COMPTE=sisadmin@mpstar.ma
   ```
6. **`scripts/bascule.sh`** — le socle atteste ; Stalwart accepte encore les
   mots de passe : rien n'est coupé.
7. **Les comptes du socle** : `sisadmin@`, puis tous les comptes inscrits ;
   **leurs rôles repris de Stalwart** ; le client de l'atelier.
8. **Stalwart derrière nginx** — `/tmp/essai-0.15/pose-basculement.sh`
   (`root`, Sadik), en trois phases :
   1. nginx sert `mail.mpstar.ma` et `autoconfig` en :80 sur `84.247.132.33`
      (défi ACME) ; `sondes.conf` devant le socle ;
   2. certbot (webroot) renouvelle le certificat de Stalwart ; le crochet
      `stalwart-certs.sh` le recopie dans `/opt/mail/certs` ;
   3. *l'agent* retire `84.247.132.33:443` du compose de Stalwart (sous
      `deploy`) ; puis nginx prend ce 443 et relaie vers `127.0.0.1:8080` en
      **écrasant** `X-Forwarded-For`.
   Puis *l'agent* : le fournisseur ACME de Stalwart passé en **HTTP-01**
   (il renouvelait par TLS-ALPN sur ce 443 ; nginx lui passe désormais les
   défis du :80 que certbot ne sert pas), `Http.useXForwarded = true`,
   redémarrage. **Fait le 2 oct.**
   **L'adresse `84.247.132.33` reste** : elle porte le MX et le PTR de
   `mail.mpstar.ma` ; seul son HTTP passe de Stalwart à nginx. La libérer
   demanderait de déplacer MX et PTR — à part, si jamais.
9. **Stalwart, annuaire OIDC** : `issuerUrl https://az.mpstar.ma/api/identite`,
   `claimUsername preferred_username`, `usernameDomain mpstar.ma`,
   `requireAudience stalwart`, `requireScopes openid email`, sans
   `claimName` ; `Authentication.directoryId` ; **redémarrage**. Vérifier :
   session par jeton, un compte connu garde son id, l'admin de secours entre.
10. **Les permissions de Stalwart** : seul `sisadmin@` garde l'écriture des
    rôles (§ 6) ; la première réconciliation des rôles passe.
11. **La crontab** : `tache-du-socle.sh` (rappels, réconciliation) à la place
    des `rappeler-*.sh`.
12. **L'atelier** : § 7.
13. **`AGENTS.md`** : Stalwart n'est plus l'autorité des mots de passe ni des
    rôles ; `stalwart-cli` passe par l'admin de secours.
14. **Les invitations** (lot 15).

**Retour arrière**, sans coût avant les invitations : `directoryId` à `null`
et redémarrage ; `useXForwarded` à `false` et le 443 de Stalwart rouvert ;
`IDENTITE` retirée et `scripts/bascule.sh rollback` ; la crontab d'avant ;
`EXTERNAL_AUTH=none` à l'atelier. Après les invitations, les mots de passe
choisis vivent dans le socle seul.

### 10.1 Le lot 9 sur l'essai (2 oct.)

| contrôle | résultat |
| --- | --- |
| reprise depuis Stalwart, à blanc puis pour de vrai, puis rejouée | 2 comptes repris, puis 0 : rejouable |
| rôle retiré **dans Stalwart** | le SIS voit toujours `superStaff` : il lit le socle |
| rôle changé **dans le socle** (`staff`, puis aucun) | le SIS suit aussitôt |
| réserve de l'atelier | `superStaff` refusé (403) ; `tutor` ajouté dans le socle → admis |

### 10.2 Le lot 10 sur l'essai (2 oct.)

| déclencheur | contrôle | résultat |
| --- | --- | --- |
| un rôle changé au socle | `staff,tutor` puis `superStaff` | copiés aussitôt dans Stalwart |
| la nuit | rôle retouché à la main dans Stalwart (`User`) | à blanc : 1 à rétablir ; pour de vrai : `superStaff` rétabli |
| un jeton signé | copie notée périmée, Stalwart à `staff` | à la connexion : `superStaff` réécrit, copie notée |
| aucun | connexion, courrier, onglet *Sécurité* sur téléphone | inchangés |

Constaté en chemin : le filtre `text` de `x:Account/query` ne trouve pas une
adresse entière ; la recherche se fait par la partie locale (`name`), puis
l'adresse se vérifie.

### 11.1 Le basculement, tel qu'il a eu lieu (2 oct.)

- **16 h 07 → 16 h 13** : déploiement avec `IDENTITE=socle` ; **16 h 13 min
  42 s** : Stalwart sur l'annuaire OIDC du socle, redémarré.
- **Comptes du socle** : 233 repris de Stalwart avec leurs rôles (195
  `eleve`, 33 `tutor`, 3 `superStaff`, 1 `staff`, `sisadmin@` `admin`),
  **aucun avec un mot de passe** ; celui de Sadik posé à la main
  (le coffre). Les sept autres
  personnes actives (journal de Stalwart depuis le 20 sept.) — Najia BAKAL,
  Halima RAHMANI, Mimoun TAIBI, Rachid SEHLI, Achraf IDBARKA, Hamza MOUHTAJ,
  Mohamed HIBATOUALLAH — entrent par l'invitation que Sadik leur envoie.
- **Mots de passe d'application** : celui de `taibi.mimoun@` gardé ; celui de
  `diffuseur@` (compte écarté en 0.03, sans connexion depuis le 20 sept.)
  retiré.
- **Atelier** : client `atelier` (`client_secret_post`, sans PKCE), réservé
  aux `tutor` ; page de connexion réduite à l'entrée par le socle ; **nginx
  refuse `POST /login`** sur `tex.mpstar.ma` (vhost, hors dépôt ; copie
  `tex.mpstar.ma.avant-0.15`).
- **Crontab** : `tache-du-socle.sh` pour les rappels, la copie des rôles à
  3 h 30 ; la sentinelle lit le quota par l'admin de secours.
- **Copies de retour** : le coffre,
  `atelier.env.avant-0.15`, la crontab d'avant (bloc-notes de la session),
  l'instantané des objets de Stalwart.
- **Recette** (compte de Sadik, téléphone et poste) : connexion, courrier par
  le relais (49 requêtes, aucune en échec), session tenue, onglet *Sécurité*,
  SIS et LMS, atelier ; `admin@` et les anciens mots de passe refusés,
  l'admin de secours admis ; copie des rôles cohérente (0 à rétablir).

## 12. La recette (lot 16)

Téléphone et poste :

- connexion par mot de passe, TOTP, clé d'accès ; invitation de bout en bout ;
- le SIS et le LMS de chaque rôle ; un changement de rôle copié dans Stalwart ;
  une écriture de rôle par le relais refusée ;
- une notification posée **avant** le basculement qui sonne **après** ; les
  rappels du cron ;
- un client IMAP par mot de passe d'application ;
- une sonde par le relais : le client banni à son adresse, les autres non ;
- **les navigateurs de Sadik qui échouaient** (Chrome et Firefox au poste, le
  téléphone), **plusieurs jours, après plus de 30 min d'inactivité** — la
  seule preuve que le chantier lève la panne qui l'a lancé.

## 13. Questions ouvertes

1. **La personne sans adresse personnelle** (1 sur 231) : un lien remis en
   main propre ?
2. **Basculer sans inviter** : à l'étape 6, le socle atteste, et les mots de
   passe Stalwart n'ouvrent plus rien ; personne n'a de mot de passe au socle
   sans invitation. Basculer en gardant le lot 15 pour plus tard, c'est
   fermer la porte à tous jusqu'à l'invitation — Sadik compris, sauf compte
   posé à la main.
