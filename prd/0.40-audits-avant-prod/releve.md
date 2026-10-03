# 0.40 — Le relevé

Une table par axe (plan § 3). **Gravité** : **bloquant** — pas de
production tant qu'il demeure ; **rentrée** — la production tient, pas une
année ; **à suivre** — réel, sans risque immédiat. Ce qui a été contrôlé et
trouvé sain s'écrit aussi, en une ligne : un point non noté est un point
non vu.

## C. Les droits

Épreuves du 3 oct., en ligne : un `superStaff` jetable (détruit,
recompté) ; l'élève, le professeur et le colleur par *Voir comme* sur la
démonstration ; un identifiant réel de chaque sorte d'objet (élève,
enseignant, classe, devoir, séance, colle, évaluation, publication,
absence, conseil, cohorte), lu en base. Les écritures ne visent que des
objets de démonstration.

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| C1 | **`sisadmin` lit et modifie toute publication du LMS**, celles des groupes de professeurs comprises, brouillons compris : `peutEcrire` rend vrai à qui tient `lms/administrer`, et `peutLire` en découle. Sadik (3 oct.) : il ne voit pas les publications des groupes de professeurs. | `lib/lms/acces.ts`, `peutEcrire`/`peutLire` | rentrée | chantier des droits |
| C1 bis | **`sisadmin` n'a pas tout ce qu'a la direction** : ni *Groupes* (`cohortes`), ni *Colloscope*, ni la grille des colles, ni *Rapports de colle*. Sadik : il voit et édite tout ce que voit et édite le `superStaff`. | `rbac_ecrans` (inventaire § 5) | rentrée | chantier des droits |
| C1 ter | `FOUNDATIONS`, décision 8 (« l'administration administre, elle ne lit pas ») ne dit pas le rôle de `sisadmin`, garant de l'intégrité (Sadik, 3 oct.) : la décision est à amender. | journal, 3 oct. | à suivre | Sadik |
| C3 | Le `superStaff` (`consulter_tout`) lit toute publication publiée, celles des groupes de professeurs comprises. **Tranché (Sadik, 3 oct.) : la direction ne voit que ce qui est publié aux élèves — jamais les groupes de professeurs.** L'écart est donc réel. | `peutLire` | rentrée | chantier des droits |
| C2 | La couverture des épreuves d'attaque est mince : quatre cas pour l'élève, aucun sur les identifiants d'autrui (`lib/__tests__/sis-attaque.test.ts`). Les épreuves de ce lot ne sont rejouables que de main d'homme. | lecture | à suivre | les épreuves de ce lot, en tests de routes |

**Sain.**
- **Sans session** : les 39 routes sans garde reconnue (inventaire § 1) rendent 401, 403 ou 404 — sauf ce qui est public par nature (`config`, `plugins`, `og-image`, `pwa-icon`, `plugin-signing-pubkey`) et `auth/stalwart-context`, qui répond 200 sans rien écrire (0.15.1). Les routes de Bulwark fermées par 0.15.1 rendent toujours 404.
- **L'élève, le professeur, le colleur hors de leur portée** : 27 lectures d'objets réels, chacune 404 ou 405 pour les trois ; les listes (`appreciations`, `colles`, `absences`, `moi`) ne rendent que la démonstration.
- **Les écritures hors du rôle** : noter, publier, rendre complet, faire l'appel, choisir une voie, imprimer les rapports — 404 pour l'élève ; le professeur ne note pas (règle 1) et n'a pas les rapports de la direction.
- **Le `superStaff`** n'atteint pas l'administration de Bulwark (`/api/admin/config`, `audit`, `plugins`, `themes`, `marketplace`, `partage` : 401) ni celle de l'identité (`/api/identite/admin/*` : 403).
- 0.22.2 a ajouté ses propres épreuves (plan 0.22.2, § 9) : le fil d'une colle, l'énoncé retenu, les rapports de la direction.

**Non éprouvé dans ce lot** : un `staff` et un `tutor` réels sur les classes
d'un autre (les jetables n'ont pas de fiche, donc pas de portée — constat de
0.22) ; le Drive du centre (dépôt à l'aveugle, 0.21) — au lot 6, avec les
quotas.

## B. L'identité

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| B1 | **Le tableau de bord de Bulwark s'ouvre par un mot de passe partagé**, sans TOTP, à côté de la connexion automatique du rôle `admin`. Sadik (3 oct.) : seul `sisadmin` l'ouvre. La porte au mot de passe est de trop ; elle donne la configuration, et l'envoi de greffons et de thèmes (`pluginsUploadEnabled: true`). Où vit le secret est hors champ. | `/api/admin/auth` : `enabled: true` ; `lib/admin/password.ts` | **bloquant** | chantier de l'identité |
| B2 | **Réglé le 3 oct.** : **La porte d'administration de Stalwart, voulue (Sadik, 3 oct.), est ouverte à tout Internet par mot de passe seul** : la page de connexion (`mail.mpstar.ma/login`) et l'authentification Basic sur `/jmap`, que le CLI emploie avec l'admin de secours. **Un compte natif sous TOTP est impossible** tant que le socle est l'annuaire global de Stalwart : éprouvé sur l'essai (journal, 3 oct.) — déplacer l'OIDC au domaine coupe tous les jetons du socle. Restent : l'admin de secours hors de l'environnement, posé le temps d'une intervention, joint par un tunnel SSH (`127.0.0.1:8080`, la clé SSH en second facteur) et jamais par `mail.mpstar.ma` ; ou l'administration par l'OIDC du socle, sous son TOTP — qui n'est plus « hors du socle ». | relevé anonyme ; épreuve sur `stalwart-essai` | rentrée | posé —  : d'Internet, `mail.mpstar.ma` n'offre plus que l'accueil (renvoyé vers `az.mpstar.ma`), ACME et l'autoconfiguration ; tout le reste rend 404. L'admin de secours ne se joint plus que depuis la machine, donc par SSH ; le dashboard au navigateur, par un tunnel SOCKS (le coffre). Vérifié de l'extérieur et de la machine. |
| B3 | **Le bannissement de Stalwart est lâche pour une porte à mot de passe** : 100 échecs par jour et par adresse avant un jour de ban ; rien contre une attaque répartie. Le socle compte de même (`ECHECS_AVANT_BANNISSEMENT = 100`), mais derrière le facteur second qu'il offre. | `stalwart-cli get Security` ; `lib/identite/bannissement.ts` | à suivre | avec B2 |
| B4 | **Le TOTP n'est obligatoire pour aucun rôle**, `sisadmin` et la direction compris : un mot de passe seul ouvre toutes les fiches du centre. | aucune exigence de `twoFactorEnabled` dans le code | rentrée — **tranché (Sadik, 3 oct.)** : obligatoire pour `admin`, `superStaff`, `staff` | chantier de l'identité |
| B5 | **Réglé pour `mail.mpstar.ma` le 3 oct.** (HSTS, CORS masqué) ; HSTS reste à poser sur `az.mpstar.ma`. **Pas de HSTS**, ni sur `az.mpstar.ma` ni sur `mail.mpstar.ma` ; Stalwart ne pose aucun en-tête de sécurité et sa politique CORS est permissive. | `curl -I` ; `stalwart-cli get Http` | rentrée | nginx (Sadik) ; Stalwart |
| B6 | **Réglé le 3 oct.** (`server_tokens off`). **nginx dit sa version** sur les deux hôtes (`server: nginx/1.24.0 (Ubuntu)`) : une indication offerte à qui cherche une faille connue. `server_tokens off;` la retire. | en-têtes de `mail.mpstar.ma/account/` (capture de Sadik, 3 oct.) et de `az.mpstar.ma` | à suivre | nginx (Sadik), avec B5 |

**Sain.**
- **Better Auth 1.7.7** : inscription fermée ; Google sans liaison implicite ni création de compte ; `x-real-ip` (posé par nginx) et non `X-Forwarded-For` ; limite de débit et bannissement comptés en base ; `/token` et l'usurpation d'identité désactivés ; mot de passe d'au moins 10 caractères ; sessions fermées à la réinitialisation. Les avis publiés en 2026 sont corrigés avant cette version (1.6.11 à 1.6.14).
- **Les cookies de session** : `__Secure-`, `HttpOnly`, `Secure`, `SameSite=Lax`, de session sans *Rester connecté* (relevés à une connexion réelle).
- **Les en-têtes du socle** : CSP à nonce, `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- **Stalwart 0.16.24** : le dashboard est fermé (`/admin/` → 404) ; la session JMAP anonyme ne porte aucun compte (elle dit les limites du serveur) ; CVE-2026-81036 (redirection OAuth non vérifiée) est corrigée depuis 0.16.20 ; mots de passe en Argon2id.

## E. Les données personnelles

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| E1 | **Aucune politique de confidentialité** n'est liée à l'écran de connexion (`loginPrivacyPolicyUrl` vide) ; des données d'élèves, mineurs pour une part, sont tenues (loi 09-08). | `/api/config` | rentrée | lot 9 |
| E2 | `/api/translate` envoie le texte d'un courrier à MyMemory (`api.mymemory.translated.net`) quand `LIBRETRANSLATE_URL` n'est pas posé. | inventaire § 4 | à examiner | lot 9 |
| E3 | **Aucune durée de conservation** : un élève parti garde son compte fermé, ses notes, ses absences, ses rapports, ses fils, indéfiniment (« un départ ferme la connexion, pas les données », `FOUNDATIONS`) ; la table des traces n'est jamais purgée. La loi 09-08 veut une durée proportionnée à la finalité. | aucune purge dans le code (`traces`, données d'élèves) | à suivre — **tranché (Sadik, 3 oct.)** : autant que nécessaire ; pas urgent ; au besoin, une opération manuelle de la direction | — |
| E4 | **Les journaux des conteneurs gardent sans fin** ce qu'ils écrivent — adresses, chemins, identifiants : `azcpge`, `sis-db` et `atelier` n'ont aucune rotation (`json-file` sans plafond) ; seul Stalwart en a une (5 × 10 Mo). Les journaux nginx tournent sur 14 jours. | `docker inspect` (`LogConfig`) | rentrée | avec I (le disque) |
| E5 | **Le domaine de chaque correspondant part chez DuckDuckGo** (`/api/favicon`, les icônes des expéditeurs) — voir J1. | inventaire § 4 | rentrée | avec J1 |

**Sain.**
- **Les notifications ne portent rien** : le relais ne reçoit qu'un signal de changement ; l'expéditeur et l'objet se chargent ensuite du socle, dans le navigateur (`/api/push/preview`).
- **Le relais est le nôtre**, désigné et verrouillé par la politique (`pushRelayUrlLocked`). Réserve : cette politique vit dans un volume ; perdu, le code retombe sur le relais de Bulwark — `NEXT_PUBLIC_PUSH_RELAY_URL` n'est pas posé à la construction.
- La télémétrie et la vérification de version de Bulwark sont éteintes ; aucune police ni aucun script n'est chargé d'un tiers (CSP `default-src 'self'`).
- Les coordonnées personnelles ne vont qu'à la scolarité (D) ; les observations du colleur ne sont plus sur *Ma fiche* (0.22.2).

## J. La surface héritée

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| J1 | **`/api/favicon` sans session** : n'importe qui fait interroger `icons.duckduckgo.com` par le serveur, pour n'importe quel domaine ; et, pour les comptes, le domaine de chaque correspondant part chez DuckDuckGo. | épreuve anonyme : `?domain=example.com` → 200 `image/png` | rentrée | lot 4 |
| J2 | **La garde des URL distantes est incomplète** (`lib/security/url-guard.ts`) : elle bloque `127.0.0.1` mais pas le reste de `127.0.0.0/8`, ni `0.0.0.0/8`, ni `100.64.0.0/10`. Par `/api/fetch-ical`, un compte connecté fait lire `http://127.0.0.2:3000/…` au socle : ses propres routes, en GET, sans cookie, sans l'`X-Real-IP` que nginx pose — la route des tâches exige aussi son secret. | `isPublicHttpUrl('http://127.0.0.2:3000/')` → vrai | à suivre | chantier de la surface |
| J3 | **L'envoi de greffons et de thèmes est actif** (`pluginsUploadEnabled: true`) alors que les greffons sont éteints (`pluginsEnabled: false`) : une porte de code dans le tableau de bord, que rien n'emploie. | `/api/admin/policy` | rentrée | avec B1 |

**Sain.**
- Le faux serveur JMAP de démonstration (`/api/dev-jmap/*`) rend 404 en production ; l'assistant d'installation (`/api/setup/*`) aussi, par `proxy.ts`.
- Les routes d'administration de Bulwark (`config`, `audit`, `plugins`, `themes`, `marketplace`, `version`, `telemetry`, `plugin-approvals`) exigent la session du tableau de bord (401).
- `translate`, `webdav`, `fetch-ical`, `calendar-agenda`, `push/preview`, `account/stalwart/jmap` exigent la session du socle ; `webdav` agit avec les droits de qui le demande.
- `fetch-ical` valide l'adresse dans la résolution même (rebond DNS compris), et chaque redirection.
- La télémétrie et la vérification de version de Bulwark sont éteintes (`BULWARK_TELEMETRY=off`, `BULWARK_UPDATE_CHECK=off`).

## H. Sauvegardes et reprise

Relevé et épreuves du 3 oct. Volumes : la base SIS 91 Mo, les données de
Stalwart 82 Mo (`/opt/mail/data`), l'atelier 43 Mo (`/opt/atelier/donnees`).

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| H1 | **Aucune sauvegarde planifiée, de rien.** La base SIS ne se sauvegarde qu'avant une migration (`migrer-sis.mjs`) : nombreuses ces jours-ci, aucune un jour sans migration. | crontabs d'`ubuntu` et de `deploy` | **bloquant** | chantier des sauvegardes |
| H2 | **Stalwart — le courrier, les agendas, le Drive du centre et toutes les pièces du LMS — n'a qu'une archive**, faite à la main avant la montée de version du 1ᵉʳ oct. (`stalwart-sauvegardes`). Elle se lit en entier (81 entrées) ; sa restauration n'est pas éprouvée. | `tar -tzf` | **bloquant** | chantier des sauvegardes |
| H3 | **Rien ne quitte la machine.** Les sauvegardes vivent dans des volumes du même disque ; un disque perdu, ou un VPS perdu, emporte tout. La forge ne garde que le code. | volumes `sis-sauvegardes`, `stalwart-sauvegardes` | **bloquant** | chantier des sauvegardes, avec 0.10.2 |
| H4 | L'atelier (projets Overleaf, Mongo) et les volumes du socle (réglages chiffrés des comptes, configuration du tableau de bord) ne sont sauvegardés par rien. | montages des conteneurs | rentrée | chantier des sauvegardes |
| H5 | Les anciennes archives de Stalwart de septembre (`/opt/sauvegardes`, à `root`, d'avant 0.15) gardent des données d'un annuaire qui n'est plus. | `ls /opt/sauvegardes` | à suivre | Sadik |
| H6 | Ce que devient le centre quand Stalwart, la base ou le disque tombent n'est pas éprouvé : l'épreuve serait la panne. | — | à suivre | l'environnement d'essai (0.10.2) |

**Sain.**
- **La restauration de la base SIS est éprouvée** : la sauvegarde du 3 oct. 11 h 28 (2,6 Mo, `pg_dump`) restaurée dans un PostgreSQL 16 jetable, sans réseau, en 2 s et sans une erreur ; personnes, inscriptions, séances, notes, publications et comptes d'identité au même compte que la production. Le jetable est détruit.
- Les sauvegardes de la base vivent hors de l'arbre de travail, dans un volume nommé, lisibles de `root` seul (`-rw-------`), et les 30 dernières sont gardées.

## F. Le stockage et ses quotas

Cible de Sadik : **250 Mo par élève, 1 Go par professeur**, réglables sans
reconstruire l'image ; le quota compte **ce qui entre par l'application,
hors courrier, Files compris** (3 oct.). La cible des staff et des
colleurs n'est pas dite. Relevé du 3 oct. : 295 comptes Stalwart,
25,5 Mo en tout ; 121 Go libres sur 193.

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| F1 | **Garde-fou posé le 3 oct.** (Sadik : 500 Mo par élève, 1 Go par professeur ou colleur, courrier compris ; le staff sans plafond ; le Drive du centre à 40 Go — 231 comptes). Reste : un compte créé ensuite n'en reçoit pas. **Aucun quota, sur aucun compte** : 0 sur 295, le Drive du centre (`lms`) compris (0.21 en prévoyait 40 Go). Tout compte — un élève compris — peut déposer dans son Files, 25 Mo par fichier, sans fin : **remplir le disque, et arrêter la plateforme entière**. | `x:Account/get` : `quotas` vides | **bloquant** | chantier des quotas |
| F2 | **Stalwart ne sait pas tenir la cible telle qu'elle est dite.** Il ne borne les octets que globalement (`maxDiskQuota` : courrier et fichiers ensemble) ; ses autres quotas comptent des objets (`maxFiles`, `maxFolders`), pas des tailles. Et les pièces du LMS de tous les professeurs vivent dans un seul compte (`lms`). Le quota d'une personne, hors courrier, se compte donc **au socle** : ses fichiers dans son Files, et ceux de son dossier dans le Drive du centre — au relais JMAP, qui voit passer chaque dépôt (`FileNode/set`). | `stalwart-cli describe StorageQuota` | **bloquant** (avec F1) | chantier des quotas |
| F3 | **Le dépôt à l'aveugle dans le Drive du centre** (0.21) : quiconque y entre dépose dans n'importe quel dossier ; sans quota sur `lms`, rien ne le borne. | journal 0.21, 25 sept. ; F1 | rentrée | avec F2 |
| F4 | **Posé le 3 oct.** — voir F1. Un garde-fou global manque aussi : un `maxDiskQuota` large sur chaque compte (le courrier compris) borne l'accident en attendant le compte fin du socle. | — | rentrée | chantier des quotas — une ligne par compte, sans code |
| F5 | « Réglable à chaud » : les plafonds du socle se lisent déjà à la demande (`ICAL_MAX_BYTES`, `TYPST_DELAI_MS`, `scanPagesMax` en base) ; les quotas devront suivre ce modèle — l'environnement relu à chaque requête, ou la configuration du centre. | `app/api/fetch-ical/route.ts` | à suivre | chantier des quotas |

**Plafonds par envoi, en place** : 50 Mo par requête (nginx,
`client_max_body_size`) ; 50 Mo par téléversement et 9,5 Mo par requête
JMAP (Stalwart) ; 25 Mo par fichier dans Files ; 4 000 caractères par
message de fil ; 200 Ko d'énoncé tapé par planche ; 2 Mo par logo ; le
nombre de pages d'un scan (réglage du centre). **Ces plafonds bornent un
envoi, pas une personne.**

## A. Le code d'un côté, le site de l'autre

Relevé du 3 oct., par lecture : `mpstar.ma` et le nom du centre, dans ce
qui **s'exécute** (hors commentaires et tests).

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| A1 | **Chaque document imprimé porte le centre en dur** : le paquet Typst du centre a pour défaut `centre: "CPGE Al Zahrawi", ville: "Rabat"`, et aucun appel ne le passe — bulletins, planches, rapports de colle. | `typst/paquets/local/azcpge/0.1.0/lib.typ`, l. 62 | **bloquant** pour un autre centre ; rentrée pour celui-ci | chantier de la séparation code/site |
| A2 | **Les comptes de démonstration sont écrits en dur** dans le code qui s'exécute : `demo.eleve@mpstar.ma`, `demo.prof@…`, `demo.colleur@…` (*Voir comme*). Sous un autre domaine, la démonstration ne s'ouvre plus. | `lib/identite/voir-comme.ts`, l. 30-32 | rentrée | idem |
| A3 | **Les scripts d'exploitation portent le domaine** : en constante (`const DOMAINE = 'mpstar.ma'` : `demo-poser`, `poser-les-groupes-lms`, `poser-l-arborescence-lms`, `sortir-du-compte-lms`), en valeur de repli silencieuse (`?? 'https://mail.mpstar.ma'` : `rappeler-*`, `partager-les-calendriers`, `renommer-les-calendriers`, `veiller-sur-stalwart`), en compte nommé (`sisadmin@`, `admin@`, l'adresse d'un professeur dans `atelier-comptes.mjs`). | lecture | rentrée | idem |
| A4 | **Des scripts lisent encore un mot de passe de `sisadmin@` dans le coffre** et s'authentifient en Basic auprès de Stalwart (`rappeler-l-appel.sh`, `rappeler-le-cahier.sh`, `partager-les-calendriers.mjs`, `renommer-les-calendriers.ts`) : depuis 0.15, `sisadmin@` n'entre plus par mot de passe — ces scripts ne marchent plus, et contredisent « aucun mot de passe dans un script ». La crontab ne les appelle plus (`tache-du-socle.sh`). | lecture ; `FOUNDATIONS`, « les machines agissent au nom d'un compte » | à suivre | ménage des scripts |
| A5 | **La marque du centre vit dans le dépôt** : ses couleurs (`marque/couleurs.json`, d'où `app/marque.css`), l'habit de l'atelier (`atelier/habillage/login.pug` : nom du centre, lien vers `mpstar.ma`), le nom de la plateforme dans l'identité (`appName`, émetteur TOTP : « AZcpge »). | lecture | à suivre | idem — à distinguer : ce qui est la plateforme, ce qui est le centre |
| A6 | **Cuits à la construction** : les `NEXT_PUBLIC_*` (inventaire § 3) — un changement de chemin, de langue par défaut ou de serveur JMAP public exige une nouvelle image. | `Dockerfile` | à suivre | avec 0.10.2 (une image promue d'un environnement à l'autre) |
| A7 | ~~`BUILD_ARGS` est dans `azcpge.env` sans que le code le lise.~~ **Erreur de l'inventaire** : `scripts/bascule.sh` le lit et le passe à la construction (3 oct.). | `scripts/bascule.sh`, l. 40-49 | — | — |

**Sain.** Le code du socle (`app`, `lib`, `components`) ne porte aucun
autre domaine : les hôtes viennent de la configuration (`IDENTITE_URL`,
`JMAP_SERVER_URL`, `STALWART_INTERNE`, `loginDomain`), le fuseau de la
base, la marque de l'écran de connexion de `azcpge.env`.

**Non éprouvé** : monter le socle sous un autre domaine par la seule
configuration (plan, axe A). L'environnement d'essai le permettrait ; il
attend la séparation dev/prod (0.10.2), qui le refondera.

## I. L'exploitation

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| I1 | **Réglé le 3 oct.** (la levée sous l'admin de secours, à blanc : 12 adresses bannies lues). **La sentinelle du courrier ne sait plus lever un bannissement** : sa réparation s'authentifie comme `admin@mpstar.ma` par mot de passe (le mot de passe d'administration de Stalwart), ce que Stalwart refuse depuis 0.15 (401). Elle détecte encore ; elle ne répare plus, et l'écrirait comme « cause inconnue ». | `scripts/veiller-sur-stalwart.sh`, l. 86-115 | rentrée | la sentinelle, sous l'admin de secours ou une clé d'API |
| I2 | **49 avis de sécurité sur les dépendances de production** (`npm audit`, 3 oct.) : 1 critique, 3 élevés, 42 modérés, 3 faibles — tous avec un correctif publié. Aucun n'est atteignable aujourd'hui, vérifié un à un pour les graves : Next.js 16.3.3 (exécution de code dans `next/og` — le socle ne l'importe nulle part, ses images passent par `sharp`) ; `sharp` (libheif — il ne lit que les logos posés par l'administration) ; `undici` (un serveur WebSocket — le socle n'en sert pas) ; `@tiptap/core` (l'éditeur du navigateur — nos rendus d'énoncés ne passent pas par lui). | `npm audit --omit=dev` ; `grep next/og` | rentrée | une montée de versions, éprouvée |
| I3 | **Des images à étiquette mouvante** : `node:24-alpine` (la construction), `postgres:16-alpine`, `redis:7.4-alpine`, `mongo:8.0`, `sharelatex:ext-ce`, `alpine:latest` (la sauvegarde). Une construction ou un redémarrage peut changer de version sans que personne le décide. | `docker ps`, `Dockerfile`, scripts | à suivre | épingler par empreinte (`@sha256:`) |
| I4 | **Les tâches planifiées** vivent dans la crontab d'un compte d'utilisateur, et leurs journaux dans `/tmp` (perdus au redémarrage, sans rotation). Les rappels du programme (0.28) et des rapports (0.22.2) y sont depuis le 3 oct. — premier passage : 21 et 1 rappels ; les trois rappels écartent désormais la démonstration. | `crontab -l` ; `/tmp/rappel-*.log` | rentrée | une unité de planification par tâche, journaux tournants |
| I5 | **Le courrier** : DMARC n'est qu'en observation (`p=none`) ; le SPF autorise, outre le MX, une adresse `169.58.239.245` dont rien ne dit l'usage. | DNS de `mpstar.ma` | à suivre — l'adresse est à Sadik (3 oct.) : le SPF est juste ; reste DMARC | DMARC en `quarantine`, le SPF rendu juste |
| I6 | **La licence AGPL** (`FOUNDATIONS`, décision 1) oblige à offrir le code source aux usagers d'un service rendu par le réseau (§ 13) : aucun écran ne l'offre, et le dépôt est privé. | aucun lien vers la source dans l'application | à suivre — **tranché (Sadik, 3 oct.)** : la licence de Bulwark reste ; le dépôt reste privé pour l'instant. L'offre de la source se posera à son ouverture | — |
| I7 | Le renouvellement des certificats n'alerte personne s'il échoue (certbot tourne, rien ne le surveille) ; les quatre hôtes sont valides jusqu'en décembre. | `openssl s_client` ; minuterie certbot | à suivre | la sentinelle du disque, étendue |

## D. Les fausses manœuvres du personnel

Lecture du code, 3 oct. : chaque geste qui élargit un public — publier,
partager, écrire à un groupe, importer, rendre visible.

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| D1 | **Une adresse de groupe dans les « droits » d'une publication ouvre ses pièces à tout le groupe**, sans que l'écran le dise. Le champ accepte toute adresse du centre ; le partage la passe telle quelle au Drive, où un groupe (`profs@`, `mpsi2026@`… — 55 groupes) donne la lecture à chacun de ses membres, dans son *Files* — alors que le LMS, qui ne compare qu'à l'adresse de la personne, ne leur montre rien. Une pièce destinée à un collègue peut ainsi partir à une promotion entière. | `lib/lms/entree.ts` (`lireDroits`) ; `lib/lms/publications.ts` (`shareWith`) ; liste des groupes | **rentrée** | refuser les adresses de groupe dans les droits, ou les nommer à l'écran |
| D2 | **Le champ des droits est une saisie libre** : ni complétion sur l'annuaire, ni nom affiché pour l'adresse tapée. Une faute de frappe vers une adresse existante donne la lecture — ou l'écriture — à la mauvaise personne. | `components/lms/lms-formulaire.tsx` | à suivre | la complétion de l'annuaire, le nom sous l'adresse |
| D3 | **Une note de DS est visible de l'élève dès sa saisie** : aucun geste de publication des notes (« Publier » un devoir pose sa date dans les agendas). Une note fausse se voit avant d'être rectifiée. | `lib/sis/suivi.ts` ; `components/sis/agenda.tsx` | rentrée — **tranché (Sadik, 3 oct.)** : la note se lit après un geste, et une note corrigée ensuite ne change pas sans explication donnée à l'élève | chantier des notes |
| D4 | **Écrire à une liste** : les groupes Stalwart (classes, promotions, matières, `profs`) sont des adresses ; le webmail n'oppose rien à un envoi vers une promotion entière, pièce jointe comprise. Qui peut écrire à quel groupe, et si un expéditeur extérieur le peut, n'est pas éprouvé (l'épreuve serait un envoi réel). | 55 groupes ; aucun contrôle relevé | à suivre | une épreuve sur l'environnement d'essai |

**Sain.**
- La publication au LMS ne vise que les classes du professeur, par cases à cocher ; les droits n'admettent que des adresses du centre (`adresse_invalide` sinon).
- Supprimer une publication retire à ses pièces les lecteurs qu'elle leur donnait (0.21).
- L'import d'un tableur passe par une simulation et une correction en place avant tout enregistrement (0.13).
- Les coordonnées personnelles d'un élève (adresse secondaire, champs de la fiche) ne vont qu'à qui tient la scolarité ; un professeur n'a que l'adresse du centre.
- Le rapport de colle : l'énoncé retenu au serveur jusqu'à son heure ; *Rendre complets* et *Publier* demandent confirmation (0.22.2) ; les observations ont quitté *Ma fiche*.
- Le fil d'une publication se modère (masquer), par son auteur et par qui la publie.

## G. Les performances

Mesures du 3 oct., en ligne, sur la production telle qu'elle est (base de
20 Mo : 7 709 séances, 248 personnes, 49 évaluations de colle). Machine :
6 cœurs, 11 Go ; charge 1,5.

| | constat | preuve | gravité | suite |
| --- | --- | --- | --- | --- |
| G1 | **L'atelier est le premier consommateur de la machine** : Overleaf et Mongo, 780 Mo à vide, et chaque compilation lance un conteneur TeX Live. Le socle tient en 170 Mo, Stalwart en 150 Mo, la base en 57 Mo. Un pic de compilations (veille d'un DS) se partage la machine avec tout le reste. | `docker stats` | à suivre | mesurer un pic sur l'essai |
| G2 | **Les réponses qui grandissent avec l'année** : *Cahiers de texte* de la direction rend chaque séance de chaque classe — 295 Ko pour un trimestre au 3 oct., ce qui sera plusieurs Mo en juin ; la collecte des rapports est bornée (300 cartes), les autres non. | mesures ci-dessous | à suivre | paginer, ou ne rendre que les sections dépliées |
| G2 bis | Aucun index sur `seances.creneau_colle_id`, la jointure de toutes les lectures de colles (évaluations, rapports, relevés). Sans effet à 8 000 séances par an. | `pg_indexes` | à suivre | une migration d'une ligne |
| G3 | **Le pic n'est pas mesuré** : une classe qui remet à la même minute, la rentrée qui inscrit tout le monde. L'épreuve se fait sur l'environnement d'essai, jamais aux heures de cours ; elle attend sa refonte (0.10.2). | — | à suivre | 0.10.2 |

**Mesuré** (le meilleur de deux appels, depuis un téléphone émulé connecté) :

| route | temps | taille |
| --- | --- | --- |
| `sis/session`, `sis/classes` | 23-26 ms | 1 Ko |
| `sis/classes/<classe>/fiches` | 65 ms | 6 Ko |
| `sis/colles` (relevé) | 65 ms | 23 Ko |
| `sis/colloscope` | 58 ms | 46 Ko |
| `sis/rapports-de-colle`, l'année | 73 ms | 3 Ko |
| `lms/direction`, publications d'un trimestre | 57 ms | 16 Ko |
| `lms/direction`, cahiers d'un trimestre | 79 ms | 295 Ko |
| une page du SIS, 4G simulée, cache vide | 3,6 s | — |
| composer des rapports de colle (Typst) | 13 ms le rapport | 200 en 2,6 s |

**Sain.** Les tables qui grandissent (présences, notes, séances, traces,
messages des fils, évaluations) ont leurs index ; les balayages séquentiels
relevés portent sur de petites tables (classes, cohortes, droits), ce qui
est le bon choix du planificateur à cette taille.

**Sain.**
- Le conteneur du socle tourne sous un compte sans privilège (`USER nextjs`).
- La sentinelle du disque alerte à 75 % et fait le ménage sûr à 85 % ; celle du courrier détecte et lève de nouveau un bannissement (I1).
- Le courrier part d'une adresse propre : nom inverse juste (`mail.mpstar.ma`), absente de cinq listes noires (Spamhaus, SpamCop, Barracuda, SORBS, PSBL) ; DKIM signé par deux clés actives (RSA, Ed25519), publiées et cohérentes.
- Les certificats des quatre hôtes sont valides (jusqu'au 8-31 déc.) et certbot tourne.
