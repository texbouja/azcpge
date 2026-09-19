# 0.00 — socle-app : journal

Ajout seul, daté. Question / Contradiction / chemin écarté.

## 2026-09-16

**Question — « adossé à un serveur d'identité » ?** Ma lecture première
reproduisait le schéma `pim` (Bulwark client OIDC d'Authentik). Réponse de
Sadik : changement de prémisse — il n'y a plus que deux applications conçues
pour fonctionner ensemble (le socle et Stalwart) ; l'expérience du schéma
multi-apps à courtier (session d'application survivant à la déconnexion) fait
abandonner la voie. → **chemin écarté, documenté** : Authentik (et toute
identité tierce) ne sera pas repris pour le socle ; l'identification s'écrit
chez nous, v0 = login du fork contre Stalwart. Acté dans FOUNDATIONS.

**Question — RBAC et rôles du SIS.** Répondue : les rôles sont des données du
métier (non-temporel) → ils vivent dans la base PostgreSQL du SIS/LMS, par
mailbox, jamais dans la couche d'identité. Invariant : rien de métier dans la
couche d'attestation ; quoique la session du socle ne porte que l'identité.

**Question — nom d'affichage du socle.** « Courrier » (comme `pim`) était ma
proposition. Réponse de Sadik : **Communications**.

**Question — locales.** Réponse : `en` et `fr` sont renseignées dans le dev ;
les autres restent supportées mais non renseignées. Locale par défaut à la
construction : `fr`.

**Question — droits d'écriture de `deploy` sur `/opt/azcpge`.** Le dépôt est
`ubuntu:ubuntu`, `deploy` ne peut pas écrire, or la bascule sous `deploy`
exécute les gates (npm ci). Modèle observé sur `/opt/cpge` : racine
`deploy:deploy` + ACL `user:ubuntu:rwX`/`user:deploy:rwX` (et default), contenu
conservé `ubuntu:ubuntu`. → commandes exactes à Sadik (lot 2).

**Contradiction — CORS Stalwart.** Craignant une origine `az.mpstar.ma` à
ajouter dans Stalwart (config en RocksDB, non lisible), un sondage OPTIONS
montre `access-control-allow-origin: *` pour l'origine `az.mpstar.ma` comme
pour `pim.mpstar.ma`. → aucune retouche Stalwart, l'inconnue fond.

**Contradiction — loader Docker.** `deploy` est membre du groupe `docker` ;
l'utilisateur courant n'en fait pas partie. Conformément à la directive
Sadik : toute construction/déploiement Docker passe par `sudo -u deploy`,
jamais `sudo` vers `root` (inscrit dans AGENTS.md, lot 1).

**Contradiction — le trafic `az.mpstar.ma`, déjà routé.** Sans vhost `az` dans
nginx, `https://az.mpstar.ma/` répond 302 vers `/flows/-/default/authentication/`
(Authentik) : le nom est attrapé par le premier bloc 443 des sites-enabled
(`login.mpstar.ma`, passé en défaut car aucun `server_name` ne matche).
C'est la surface courtier du schéma antérieur — celle qu'on remplace. Le vhost
`az` par `server_name az.mpstar.ma` (exact) reprendra le trafic 80 et 443 ;
rien à faire du côté d'Authentik, qui retrouve une surface qu'il ne voit plus.

**Contradiction — la pile du courtier tournait encore.** Le gel du 9 septembre
avait sorti Stalwart du réseau de l'ancienne pile, mais Authentik (`/opt/login`),
l'ancien Bulwark (`/opt/pim`), l'Atelier LaTeX (`/opt/atelier`) et la base
`cpge-postgres` (SIS/LMS, réseau `cpge_default`) étaient toujours en marche —
et attrapaient déjà `az.mpstar.ma` (302 vers `/flows/-/default/authentication/`).
Décision Sadik : **mise hors ligne** le 2026-09-16. Arrêt seul, `compose
stop`, volumes et données intacts, réversible à volonté. Conséquences
immédiates : login/tex/pim 502, sis 500 (le serveur de dev `sis` perd sa base).
Seul Stalwart reste en marche. Rien à redéclarer côté Stalwart (il n'avait rien
dans la base du courtier) — reste à retirer son network `annuaire`.

**Chemin écarté — API de gestion REST de Stalwart.** Toute reconfiguration
visait `http://127.0.0.1:8080/api/admin/*` (schéma REST du gestionnaire modelé
jusqu'en 0.15) → 404. **Depuis 0.16 la gestion passe par JMAP (`/jmap`)** :
WebUI « Portal » (`/admin`) et CLI dédié `stalwart-cli` (déclaratif,
`apply` idempotent, binaire officiel v1.0.12 sur GitHub — téléchargeable sans
install). → la reconfiguration s'écrira en plan déclaratif, pas en REST.

**À venir — comptes de recette.** Un compte Stalwart réel, et si possible un
second avec TOTP activé (`totp_required`), pour la recette du lot 6. Noms
attendus de Sadik ; sinon, je propose et je pose des secrets générés.

**Réponse — comptes de recette (même session).** Sadik retient ma proposition :
`recette@mpstar.ma` (mot de passe seul) et `recette-totp@mpstar.ma` (TOTP
actif), dédiés à la recette. Posés, mots de passe générés, TOTP provisionné.

**Réponse — l'admin de Stalwart est `admin@mpstar.ma`.** Sadik l'a désigné
admin du serveur de courrier ; mot de passe posé sur le compte et consigné dans
`azcpge.env` (le mot de passe d'administration de Stalwart). Le secret de récupération
(la porte de secours dans l'environnement de Stalwart) reste la voie CLI de
secours, distincte du compte d'administration.

**Décision — oublier les utilisateurs du courtier.** Les comptes Authentik
`akadmin` (hr) et `essai.ldap` (hq) n'ont plus de sens une fois l'annuaire
externe écarté : supprimés de Stalwart. Le Directory OIDC `jd2ms3wyabaa`
(sur login.mpstar.ma) est supprimé et `Authentication.directoryId` passe à
`null` : Stalwart revient en **annuaire interne**, seule autorité des mots de
passe. Il répondait au projet « le socle a la main » : les comptes qui
s'authentifiaient par le courtier (les ~250 comptes actifs) n'ont pas de mot de
passe local et attendent une migration séparée.

**Chemin écarté — login des comptes par `/api/auth` (OAuth).** Le flux
`authorization_code` de la WebUI échoue en 401 : aucun objet `OAuthClient`
n'est enregistré sur le serveur (`query OAuthClient` → vide), le endpoint
exige PKCE S256 et n'aura de client que si on en pose un. Le socle n'en a pas
besoin : la vérification des comptes se fait en **Basic sur
`/jmap/session`** (HTTP 200) — c'est le point d'appui du login du fork. Les
hypothèses « le login Stalwart est cassé » tenaient à un mauvais endpoint
(`/jmap` nu répond 401, normal).

**Contradiction — le TOTP n'est pas un type de credential.** « Totp » comme
`@type` est rejeté (`invalidPatch`) : `x:PasswordCredential` n'expose que
`secret` et `otpAuth` (chaîne URI, pas objet). Le TOTP se pose sur la
credential Password du compte cible via
`update Account <id> --field 'credentials={"0":{"@type":"Password","secret":"…","otpAuth":"otpauth://…"}}'`.
Conséquence pour la recette : un compte à 2FA refuse le Basic (`/jmap/session`
→ 402 « MFA code required ») — la connexion passe par OAuth (l'appleton des
codes) ou une application password. Le socle v0 (login Basic) ne pourra donc
charger `recette-totp` qu'après la prise en charge du TOTP côté socle : ce
compte sert justement à la tester.

**À faire — réseau `annuaire`.** `/opt/mail/docker-compose.yaml` déclare
`networks.annuaire` (external) hérité de l'outpost du courtier ; le retirer
relève d'une bascule Stalwart, hors socle (à proposer séparément).

**Contradiction — BUILD_ARGS un `K=V` nu en argument.** Le premier
jet de `BUILD_ARGS` passait la valeur telle quelle (`NEXT_PUBLIC_DEFAULT_LOCALE=fr`)
en argument positionnel : docker buildx 29 exige `--build-arg KEY=VALUE` et
rejette un second chemin (« requires 1 argument »). La procédure suivie est
celle du README Bulwark (`docker build --build-arg … -t … .`), appliquée par
`build_args_env` dans la bascule. Trois pièges annexes au passage : GNU
`grep -E` ignore l'indicateur `(?i)` (le pré-vol alertait à tort « env
incomplet »), `while read` saute la dernière ligne d'un fichier sans `\n`
final (l'argument était lu vide, d'où un premier build sans locale), et le
premier build (sans arg) servait `/en` par défaut. Bascule refaite avec
`--build-arg NEXT_PUBLIC_DEFAULT_LOCALE=fr` : accueil `/fr`, santé OK.

**Contradiction — les comptes hérités n'ont aucune credential locale.**
La bascule en annuaire interne a privé les comptes de l'ancien schéma
(connus par OIDC via le Directory externe supprimé) de tout moyen de
s'authentifier : `credentials: {}` sur les 245 comptes du domaine — le
premier de contrôle, `boujaida.sadik` (id `p`), ne portait que ses données
(30 Mo). Chemin pris : mots de passe **repris un à un** par l'administrateur
via `update Account <id> --field 'credentials={"0":{"@type":"Password",…}}'`,
vérifiés en Basic sur `/jmap/session` (public : 200, TLS OK). Le plan prévu
(« les comptes gardent leurs mots de passe ») tenait à la pérennité du mode
d'auth ; la migration des ~244 comptes restants est un chantier dédié qui
attendra une consigne (fichier CSV, politique initiale, ou saisie au fil de
l'eau).
## 2026-09-19

**Le sous-titre de la connexion devient un réglage.** Il affichait « Webmail »
depuis les traductions (`login.title`) : un centre qui s'appelle autrement ne
pouvait pas le dire, et rien dans l'interface d'administration ne l'atteignait.

Nouveau réglage `loginSubtitle` (`LOGIN_SUBTITLE`), éditable dans l'onglet
Branding, surchargeable par hôte comme les autres champs de marque. Vide, la
traduction reprend la main — le comportement d'avant.

`{centre}` y est remplacé par `loginCompanyName`. Écrire le nom de
l'établissement une seconde fois donnerait deux endroits à corriger le jour où
il change, et l'un des deux serait oublié. Le marqueur tolère espaces et casse :
il se saisit à la main.
