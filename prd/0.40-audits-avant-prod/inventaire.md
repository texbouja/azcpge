# 0.40 — Inventaire (lot 1)

Relevé du 3 oct. 2026, au commit `bea448e4`. **La matière des lots qui
suivent, pas un jugement** : ce qui est ouvert, où entre une donnée, ce que
le code lit de son environnement, ce qui sort de la machine. Les constats
vont au relevé (`releve.md`).

## 1. Les routes

157 routes : 155 sous `app/api`, plus le relais JMAP du socle
(`app/jmap/[[...chemin]]`) et `app/.well-known/jmap`.

La colonne *garde* dit ce que le fichier appelle, relevé par motif :
`ecran:<écran>/<action>` (`exigerEcran`, le RBAC du SIS et du LMS),
`session-socle` (les identifiants du socle), `acteurDe`, `colleur`
(`colleurDuCreneau`), `lecteurDe` (réclamations), `secret-taches`.
**à lire** : aucune garde reconnue — elle peut se tenir ailleurs (le
middleware `proxy.ts`, un 404 en mode socle, un jeton propre) ; le lot 2
la lit route par route. Une garde reconnue n'est pas une garde suffisante :
la portée (*ses* données) se vérifie au lot 2.

Déjà su, en amont des routes :
- `proxy.ts` rend 404 sur `/api/setup/*` une fois l'installation passée ;
- 0.15.1 a fermé en mode socle `auth/session`, `verify`,
  `totp-token-exchange`, `pair/create`, `impersonate` (404, éprouvé de
  l'extérieur).

| route | méthodes | garde |
| --- | --- | --- |
| `/api/account/stalwart/jmap` | POST | session-socle |
| `/api/admin/audit` | GET | admin-bulwark |
| `/api/admin/auth` | POST GET DELETE | admin-bulwark, session-socle |
| `/api/admin/branding` | POST DELETE | admin-bulwark |
| `/api/admin/branding/[filename]` | GET | **à lire** |
| `/api/admin/change-password` | POST | admin-bulwark |
| `/api/admin/config` | GET PATCH DELETE | admin-bulwark |
| `/api/admin/marketplace` | GET POST | admin-bulwark |
| `/api/admin/marketplace/[slug]` | GET | admin-bulwark |
| `/api/admin/oauth/setup` | POST | admin-bulwark, session-socle |
| `/api/admin/partage` | GET PUT | admin-bulwark, session-socle |
| `/api/admin/plugin-approvals` | GET POST DELETE | admin-bulwark |
| `/api/admin/plugins` | GET POST PATCH DELETE | admin-bulwark |
| `/api/admin/plugins/[id]/bundle` | GET | **à lire** |
| `/api/admin/plugins/[id]/config` | GET PUT DELETE | admin-bulwark, session-socle |
| `/api/admin/policy` | GET PUT | admin-bulwark |
| `/api/admin/telemetry` | GET POST | admin-bulwark |
| `/api/admin/themes` | GET POST PATCH DELETE | admin-bulwark |
| `/api/admin/themes/[id]/css` | GET | **à lire** |
| `/api/admin/version` | GET POST | admin-bulwark |
| `/api/auth/impersonate` | GET | **à lire** |
| `/api/auth/oauth/metadata` | GET | **à lire** |
| `/api/auth/pair/create` | POST | **à lire** |
| `/api/auth/pair/redeem` | POST | **à lire** |
| `/api/auth/reauth/sso/complete` | POST | **à lire** |
| `/api/auth/session` | POST GET PUT DELETE | **à lire** |
| `/api/auth/session/activity` | POST | **à lire** |
| `/api/auth/session/slots` | GET | **à lire** |
| `/api/auth/sso/complete` | POST | **à lire** |
| `/api/auth/sso/start` | POST | **à lire** |
| `/api/auth/stalwart-context` | POST | **à lire** |
| `/api/auth/token` | POST PUT DELETE | **à lire** |
| `/api/auth/totp-token-exchange` | POST | **à lire** |
| `/api/auth/verify` | POST | **à lire** |
| `/api/caldav/discover` | POST | session-socle |
| `/api/calendar-agenda` | POST | session-socle |
| `/api/config` | GET | **à lire** |
| `/api/dev-jmap/[...path]` | GET POST | dev |
| `/api/favicon` | GET | **à lire** |
| `/api/fetch-ical` | POST | session-socle |
| `/api/health` | GET | dev |
| `/api/identite/[...all]` | GET POST | better-auth |
| `/api/lms/administration` | POST | acteurDe, ecran:lms/administrer |
| `/api/lms/annonces` | POST | acteurDe, ecran:lms/publier |
| `/api/lms/cahier` | GET | acteurDe, ecran:lms/consulter |
| `/api/lms/cahier/[seanceId]` | PUT | acteurDe, ecran:lms/consulter |
| `/api/lms/cahier/[seanceId]/pieces` | POST DELETE | acteurDe, ecran:lms/consulter |
| `/api/lms/categories` | PUT | ecran:lms/administrer |
| `/api/lms/cohortes` | GET POST | **à lire** |
| `/api/lms/cohortes/[id]` | PUT DELETE | **à lire** |
| `/api/lms/colles` | GET | ecran:lms/consulter |
| `/api/lms/colles/completer` | GET POST | acteurDe, ecran:lms/publier |
| `/api/lms/colles/evaluations` | GET PUT | colleur |
| `/api/lms/colles/evaluations/cloture` | POST | colleur |
| `/api/lms/colles/fil/[seanceId]` | GET POST PATCH | acteurDe, ecran:lms/consulter |
| `/api/lms/colles/mes-rapports` | GET | acteurDe, ecran:lms/consulter |
| `/api/lms/colles/planches` | GET PUT | colleur |
| `/api/lms/colles/planches/apercu` | POST | colleur |
| `/api/lms/colles/planches/enonces` | GET | colleur |
| `/api/lms/colles/planches/groupe` | GET | colleur |
| `/api/lms/colles/programme` | GET PUT | acteurDe, ecran:lms/consulter |
| `/api/lms/colles/publication` | POST | colleur |
| `/api/lms/colles/rapports` | GET | colleur |
| `/api/lms/colles/voie` | GET PUT | ecran:lms/publier |
| `/api/lms/cours` | GET | ecran:lms/consulter, session-socle |
| `/api/lms/direction` | GET | acteurDe, ecran:lms/consulter |
| `/api/lms/programmes` | GET | acteurDe, ecran:lms/consulter |
| `/api/lms/publications` | GET POST | acteurDe, ecran:lms/consulter, ecran:lms/publier |
| `/api/lms/publications/[id]` | GET PATCH DELETE | acteurDe |
| `/api/lms/publications/[id]/fil` | GET POST PATCH | acteurDe, ecran:lms/consulter |
| `/api/og-image` | GET | **à lire** |
| `/api/plugin-approval-status` | GET POST | **à lire** |
| `/api/plugin-signing-pubkey` | GET | **à lire** |
| `/api/plugins` | GET | **à lire** |
| `/api/push/preview` | GET | session-socle |
| `/api/pwa-icon/[size]` | GET | **à lire** |
| `/api/pwa-screenshot/[variant]` | GET | **à lire** |
| `/api/relai/[...chemin]` | GET POST DELETE | **à lire** |
| `/api/scan` | GET | ecran:lms/consulter |
| `/api/scan/pdf` | POST | ecran:lms/consulter |
| `/api/settings` | GET POST DELETE | **à lire** |
| `/api/setup/branding` | POST DELETE | **à lire** |
| `/api/setup/finish` | POST | **à lire** |
| `/api/setup/status` | GET | **à lire** |
| `/api/setup/step` | POST | **à lire** |
| `/api/setup/test-jmap` | POST | **à lire** |
| `/api/setup/token` | POST | **à lire** |
| `/api/sis/absences` | GET | ecran:absences/consulter |
| `/api/sis/absences/[id]` | PUT | ecran:absences/justifier |
| `/api/sis/appel/[seanceId]` | GET PUT | ecran:absences/appeler, ecran:absences/consulter |
| `/api/sis/appreciations` | GET PUT | ecran:appreciations/consulter, ecran:appreciations/ecrire |
| `/api/sis/baremes` | GET POST | ecran:baremes/consulter, ecran:baremes/ecrire |
| `/api/sis/baremes/[id]` | PATCH DELETE | ecran:baremes/ecrire |
| `/api/sis/calendriers/[classeId]` | POST | ecran:edt/ecrire, session-socle |
| `/api/sis/classes` | GET | ecran:classes/consulter |
| `/api/sis/classes/[classeId]/fiches` | GET | ecran:classes/consulter |
| `/api/sis/cohortes` | GET POST | ecran:cohortes/consulter, ecran:cohortes/ecrire |
| `/api/sis/cohortes/[id]` | PUT DELETE | ecran:cohortes/ecrire |
| `/api/sis/colles` | GET | ecran:colles/consulter |
| `/api/sis/colloscope` | GET | ecran:colloscope/consulter |
| `/api/sis/colloscope/[classeId]` | GET PUT | ecran:colloscope/consulter, ecran:colloscope/ecrire |
| `/api/sis/colloscope/[classeId]/publication` | PUT | ecran:colloscope/ecrire, session-socle |
| `/api/sis/colloscope/import` | POST | ecran:colloscope/ecrire |
| `/api/sis/colloscope/lignes/[id]` | PUT | ecran:colloscope/ecrire |
| `/api/sis/colloscope/niveaux/[niveau]` | PUT | ecran:colloscope/ecrire |
| `/api/sis/colloscope/niveaux/[niveau]/publication` | POST | ecran:colloscope/ecrire |
| `/api/sis/composition` | GET | ecran:parametres/consulter |
| `/api/sis/conseils` | GET POST | ecran:conseils/consulter, ecran:conseils/tenir |
| `/api/sis/conseils/[id]` | GET PATCH | ecran:conseils/consulter, ecran:conseils/tenir |
| `/api/sis/conseils/[id]/bulletin` | GET | ecran:conseils/tenir |
| `/api/sis/conseils/[id]/bulletin/jeton` | POST | ecran:conseils/tenir |
| `/api/sis/conseils/[id]/bulletins` | GET | ecran:conseils/tenir |
| `/api/sis/conseils/[id]/cloture` | GET POST PUT DELETE | ecran:conseils/consulter, ecran:conseils/valider |
| `/api/sis/devoirs` | GET | ecran:notes/consulter |
| `/api/sis/devoirs/[id]` | PATCH | ecran:notes/saisir |
| `/api/sis/devoirs/[id]/colles` | GET | ecran:notes/saisir |
| `/api/sis/devoirs/[id]/notes` | GET PUT POST | ecran:notes/consulter, ecran:notes/saisir |
| `/api/sis/edt` | GET | ecran:edt/consulter |
| `/api/sis/grille-colles` | GET PUT | ecran:grille_colles/consulter, ecran:grille_colles/ecrire |
| `/api/sis/import/[action]` | POST | ecran:cohortes/ecrire |
| `/api/sis/invitations` | POST | ecran:inscriptions/ecrire, session-socle |
| `/api/sis/ma-semaine` | GET | ecran:ma_semaine/consulter |
| `/api/sis/matieres` | GET | ecran:inscriptions/consulter |
| `/api/sis/mes-colles` | GET | ecran:mes_colles/consulter |
| `/api/sis/moi` | GET | ecran:fiche/consulter |
| `/api/sis/mon-bulletin/[valeur]` | GET | ecran:bulletin/consulter |
| `/api/sis/moyennes` | GET | ecran:notes/consulter |
| `/api/sis/parametres` | GET PUT | ecran:absences/consulter, ecran:parametres/ecrire |
| `/api/sis/periodes` | GET POST | ecran:agenda/consulter, ecran:agenda/ecrire |
| `/api/sis/periodes/[id]` | PATCH PUT DELETE | ecran:agenda/ecrire |
| `/api/sis/periodes/[id]/colle` | PUT | ecran:agenda/ecrire, session-socle |
| `/api/sis/periodes/[id]/devoir` | PUT | ecran:agenda/ecrire |
| `/api/sis/periodes/choix-colle` | GET | ecran:agenda/ecrire |
| `/api/sis/personnes` | GET POST | ecran:inscriptions/consulter, ecran:inscriptions/ecrire, session-socle |
| `/api/sis/personnes/[id]` | GET PATCH | ecran:inscriptions/consulter, ecran:inscriptions/ecrire, session-socle |
| `/api/sis/personnes/[id]/affectations` | PUT | ecran:inscriptions/ecrire, session-socle |
| `/api/sis/personnes/[id]/compte` | POST | ecran:inscriptions/ecrire, session-socle |
| `/api/sis/rapports-de-colle` | GET | acteurDe, ecran:rapports_colles/consulter |
| `/api/sis/rapports-de-colle/pdf` | GET | acteurDe, ecran:rapports_colles/consulter |
| `/api/sis/reclamations` | GET | lecteurDe |
| `/api/sis/reclamations/[id]` | GET POST PATCH | lecteurDe |
| `/api/sis/reclamations/objet` | GET POST PATCH | lecteurDe |
| `/api/sis/rectifications` | GET POST | ecran:notes/consulter, ecran:notes/rectifier |
| `/api/sis/rectifications/[id]` | PUT | ecran:notes/saisir |
| `/api/sis/regles` | GET POST DELETE | ecran:edt/consulter, ecran:edt/ecrire |
| `/api/sis/regles/[id]` | PATCH | ecran:edt/ecrire |
| `/api/sis/session` | GET | session-socle |
| `/api/system/update-status` | GET | dev |
| `/api/taches/[tache]` | POST | secret-taches |
| `/api/translate` | POST | session-socle |
| `/api/webdav` | POST | session-socle |
| `/api/wopi/files/[fileId]` | GET POST | **à lire** |
| `/api/wopi/files/[fileId]/contents` | GET POST | **à lire** |
| `/api/wopi/launch` | POST | session-socle |
| `/api/wopi/status` | GET | session-socle |
| `/jmap/[[...chemin]]` | GET POST | **à lire** — le relais JMAP |
| `/.well-known/jmap` | GET | **à lire** |

## 2. Les portes d'entrée de données

Ce qui reçoit un fichier ou un corps binaire, au socle (axe F) :

| porte | ce qui entre | plafond relevé |
| --- | --- | --- |
| `/jmap` (relais) → Stalwart `upload` | pièces jointes, Files, **pièces du LMS**, planches déposées, remises, scans enregistrés | celui de Stalwart (`maxSizeUpload`), à lire au lot 6 |
| `/api/scan/pdf` | les pages d'un scan | `scanPagesMax` (réglage du centre) |
| `/api/lms/colles/planches/apercu` | l'aperçu d'une planche | à lire |
| `/api/wopi/files/[fileId]/contents` | l'édition en ligne (WOPI) | à lire |
| `/api/webdav` | WebDAV | à lire |
| `/api/admin/branding`, `/api/setup/branding` | logos | 2 Mo |
| `/api/admin/plugins`, `/api/admin/themes`, `/api/admin/marketplace` | greffons et thèmes | `MAX_PLUGIN_SIZE`, `MAX_THEME_SIZE` |
| `/api/relai/[...chemin]` | abonnements de notification | à lire |
| `/api/dev-jmap/[...path]` | le faux serveur de démonstration de Bulwark | 50 Mo déclarés |
| textes en base | publications, cahier, commentaires, fils, observations | 4 000 car. (fils) ; planche 200 Ko ; le reste à lire |

**L'essentiel du volume passe par le relais vers Stalwart** : un quota
par personne (axe F) se tient donc là, ou dans Stalwart, pas dans les
routes du socle.

## 3. Ce que le code lit de son environnement

Lu par `process.env.X` (hors tests), ou par la table de
`lib/admin/config-manager.ts` (`APP_NAME`, `LOGIN_DOMAIN`, `FAVICON_URL`…,
lecture dynamique).

- **Cuit à la construction** (`NEXT_PUBLIC_*`, `ARG` du `Dockerfile`) — ne
  change pas sans reconstruire l'image : `NEXT_PUBLIC_BASE_PATH`,
  `NEXT_PUBLIC_LOCALE_PREFIX`, `NEXT_PUBLIC_DEFAULT_LOCALE`,
  `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_JMAP_SERVER_URL`,
  `NEXT_PUBLIC_PUSH_RELAY_URL`, `NEXT_PUBLIC_PARENT_ORIGIN`,
  `NEXT_PUBLIC_APP_VERSION`, `NEXT_PUBLIC_GIT_COMMIT`.
- **Lu au démarrage ou à la demande** : le reste — identité (`IDENTITE*`),
  base (`SIS_DATABASE_URL`), Stalwart (`JMAP_SERVER_URL`,
  `STALWART_INTERNE`), tâches (`TACHES_*`, `RAPPEL_*`), Typst (`TYPST_*`),
  journaux, télémétrie, données (`*_DATA_DIR`, `ADMIN_*`).
- `BUILD_ARGS` est lu par `scripts/bascule.sh`, qui le passe à la
  construction (corrigé le 3 oct. : l'inventaire le disait sans lecteur).
  `HOSTNAME` et `PORT` sont lus par le serveur Next lui-même.
- **`TZ`** n'est lu que par six fichiers de tests, qui le changent pour
  prouver que le code n'en dépend pas : aucune lecture applicative.

## 4. Ce qui sort de la machine

Hôtes écrits dans le code (hors tests, hors exemples `*.example`) :

| hôte | qui l'appelle | quand |
| --- | --- | --- |
| `icons.duckduckgo.com` | `/api/favicon` | l'icône du domaine d'un correspondant, **depuis le serveur** |
| `api.mymemory.translated.net` | `/api/translate` | la traduction d'un courrier ; `LIBRETRANSLATE_URL` sinon |
| `extensions.bulwarkmail.org` | `/api/admin/marketplace` | le catalogue de greffons |
| `notifications.relay.bulwarkmail.org` | `lib/push-relays.ts` | le relais de notifications de Bulwark — le nôtre le remplace (0.04.3) |
| `telemetry.` / `version.telemetry.bulwarkmail.org` | télémétrie, vérification de version | `BULWARK_TELEMETRY=off`, `BULWARK_UPDATE_CHECK=off` |
| `randomuser.me`, `img.freepik.com` | `components/ui/avatar.tsx`, la démonstration de Bulwark | avatars d'adresses d'exemple |
| `www.youtube-nocookie.com` | `lib/plugin-types.ts` | origine permise aux greffons |
| l'adresse donnée par l'utilisateur | `/api/fetch-ical` | un agenda distant |
| `mail.mpstar.ma` | scripts d'exploitation, valeurs de repli | axe A |

Et ce qui sort par construction : le courrier (SMTP de Stalwart), le relais
de notifications vers les services push des navigateurs, l'OIDC de Google
quand il viendra.

## 5. La matrice des droits d'écran

`rbac_ecrans`, lue le 3 oct. (✎ : accès en écriture). Le RBAC dit ce
qu'un rôle peut faire ; la portée (sa classe, ses élèves, soi) se vérifie
route par route.

| écran | eleve | tutor | staff | superStaff | admin |
| --- | --- | --- | --- | --- | --- |
| absences | consulter | appeler✎ consulter | appeler✎ consulter justifier✎ | appeler✎ consulter justifier✎ | appeler✎ consulter✎ justifier✎ |
| agenda | consulter | consulter | consulter ecrire✎ | consulter ecrire✎ | consulter✎ ecrire✎ |
| appreciations | consulter | consulter ecrire✎ | consulter | consulter | consulter✎ ecrire✎ |
| baremes |  |  | consulter | consulter ecrire✎ | consulter✎ ecrire✎ |
| bulletin | consulter |  |  |  |  |
| classes |  | consulter | consulter | consulter | consulter✎ |
| cohortes |  |  | consulter | consulter ecrire✎ |  |
| colles |  | consulter | consulter | consulter | consulter✎ |
| colloscope |  |  | consulter ecrire✎ | consulter ecrire✎ |  |
| conseils |  | consulter valider✎ | consulter tenir✎ | consulter excepter✎ tenir✎ valider✎ | consulter✎ excepter✎ tenir✎ valider✎ |
| edt | consulter | consulter | consulter ecrire✎ | consulter ecrire✎ | consulter✎ ecrire✎ |
| fiche | consulter | consulter | consulter | consulter | consulter✎ ecrire✎ |
| grille_colles |  | consulter | consulter | consulter ecrire✎ |  |
| import |  |  |  | consulter ecrire✎ | consulter✎ ecrire✎ |
| inscriptions |  |  | consulter | consulter ecrire✎ | consulter✎ ecrire✎ |
| lms | consulter | consulter publier✎ |  | consulter consulter_tout | administrer✎ consulter✎ consulter_tout✎ |
| ma_semaine |  | consulter |  |  |  |
| mes_colles | consulter |  |  |  |  |
| notes | consulter | consulter rectifier✎ | consulter saisir✎ | consulter saisir✎ | consulter✎ rectifier✎ saisir✎ |
| parametres |  |  |  | consulter ecrire✎ | consulter✎ ecrire✎ |
| rapports_colles |  |  |  | consulter |  |
| reclamations | deposer✎ |  | consulter traiter✎ | consulter | consulter✎ traiter✎ |
