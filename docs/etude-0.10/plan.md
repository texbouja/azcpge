# Plan — chantier 0.10 · Image custom Bulwark

**Objet : vérifier la faisabilité factuelle des idées du draft. Rien d'autre.**

`FOUNDATIONS.md` décrivait l'ancien projet, il n'a **plus autorité** ici. Le
présent est dans ce dossier : l'hôte unique, l'identification de notre main,
et le temps déposé dans Stalwart.

Le chantier ne décide de rien hors de ce dossier : aucun effet de bord sur les
chantiers `0.xx`, sur `FOUNDATIONS.md`, sur le code, sur les machines.

## 1. L'idée

Reprendre le dépôt dev de Bulwark et y poser `sis` et `lms` comme on y
pose les modules courrier, calendrier, contacts, files, est de l'ordre du
**socle** : c'est réécrire Bulwark selon notre cahier des charges, pas greffer
sur ce qui existe. La voie plugin officielle est **écartée** — un plugin
enrichit un module existant, il n'en pose pas de nouveau.

Construire une image custom localement ; retirer Authentik ; Overleaf autonome ;
le PWA existant porte aussi les écrans maison.

Le point d'entrée est **`mpstar.ma`**, un seul hôte, qui expose une page
d'accueil avec un menu de connexion. `sis.` et `lms.` ne reparaissent pas comme
sous-domaines — les modules maison vivent sous l'hôte unique, comme les modules
Bulwark n'ont pas de sous-domaine. L'identification devient **de notre main**,
y compris son écriture : Bulwark n'étant pas autonome de ce côté (il est client,
pas fournisseur), nous écrivons l'authentification dans le socle qui le remplace.

**Le temps est déposé dans Stalwart.** Pour l'emploi du temps et l'agenda, le
SIS devient un **créateur d'événements**, exactement comme le module calendrier
de Bulwark : mêmes canaux, mêmes formes. L'EDT et l'agenda SIS ne sont que des
formes spécialisées d'un créateur de calendrier classique, et leurs événements
sont **partagés par nature**. Le socle devient la **source de vérité sur le
temps** : la logique métier y dépose et en tire ses données temporelles. La
base de données du SIS reste nécessaire pour le non-temporel, mais elle peut
elle-même **puiser par script** les mesures de temps dans Stalwart (la date
d'un devoir, par exemple). Le potentiel de Stalwart de ce côté n'est peut-être
pas exploré à fond.

**La base du SIS et du LMS vit dans son propre conteneur PostgreSQL**, séparée
de la logique : les vraies données de production ne sont pas mêlées au socle.
L'image du socle se reconstruit et se redéploie sans toucher aux données ; la
base, elle, ne bouge pas.

**Le fork s'appelle `azcpge`.** Il vit dans `/opt/azcpge`, en parallèle du
projet actuel, et s'expose sur **`az.mpstar.ma`** (sous-domaine créé le 16
septembre ; le serveur de dev du projet actuel n'est pas touché).

## 2. La source

- **Référence canonique** : `https://github.com/bulwarkmail` (l'organisation,
  plus large que le seul webmail).
- **Clone local** : `/home/ubuntu/bulwark/webmail` — dépôt officiel suivi,
  tag **1.9.2**. `themes/` à côté.
- **Le fork `azcpge`** : `/opt/azcpge` (copie de travail du dépôt, `origin`
  pointée sur le dépôt canonique), branche de travail à créer ; matière du
  socle à deux mains.
- **Licence** : AGPL-3.0, lignée MIT conservée dans `NOTICE`. **Décision : le
  fork garde la licence du projet original** — AGPL-3.0, GPL-compatible, un
  choix assumé d'open source. Tout ce qui circule porte `azcpge`,
  `sis`, `lms` sous AGPL-3.0.
- Dépôts voisins utiles à la mesure : `plugins` (borne de l'API),
  `homeassistant-jmap` (preuve qu'un consommateur JMAP vit hors de Bulwark),
  `relay` (push mobile), `legacy-proxy` (inverse : un front JMAP devant un
  serveur IMAP — inutile chez nous, Stalwart est le backend). **Next.js est la
  seule voie de développement** : rien de ce qu'on écrit ne sort de cet arbre.

## 3. État de la vérification

Chaque idée du draft a son fait établi (lu dans le clone ou l'org) et, le cas
échéant, son reste à vérifier.

| # | L'idée | Fait établi | Reste à vérifier |
| --- | --- | --- | --- |
| 1 | Poser `sis`/`lms` dans le socle | La voie plugin est écartée : un plugin enrichit un module (`hooks`, slots, liste `api.*` fermée), il n'en pose pas de nouveau — l'iframe bacé à sable ne voit ni routes ni serveur. L'intégration des applications maison est de l'ordre du socle : **routes d'hôte** dans l'arbre `webmail`, c'est-à-dire un fork et une refonte du cahier des charges. | L'empreinte de la refonte : ce qu'on garde du socle (client JMAP, OIDC, PWA, calendrier) et ce qui tombe. |
| 2 | L'identification est de notre main | Bulwark est **client OIDC**, pas fournisseur ; aucune base d'utilisateurs (identité = session JMAP Stalwart + l'admin unique). Nous écrivons donc l'authentification dans le socle (formulaire + menu de connexion de l'accueil, sessions). | La forme : où vivent les sessions, où se vérifient les mots de passe — annuaire Stalwart ou notre registre — et ce que `lib/oauth` du webmail garde. |
| 3 | Image custom locale | La construction ne cuit rien : `npm ci`, `next build`, runtime standalone `node server.js`. Les ajouts maison arrivent par env/volumes (`PLUGIN_DEV_DIR`, bundle esbuild au vol). Un fork = plus qu'un écart d'environnement : des routes d'hôte. | L'écart réel entre notre déploiement et l'amont (le diff que nous avons déjà). |
| 4 | Stalwart, source de vérité sur le temps | Bulwark parle JMAP natif (RFC 8620) ; calendrier = capabilité `urn:ietf:params:jmap:calendars`, compte résolu via `primaryAccounts`. Le SIS devient un **créateur d'événements** comme le calendrier de Bulwark — EDT et agenda sont des formes spécialisées d'un créateur de calendrier, leurs événements **partagés par nature**. La base du SIS reste le dépôt du non-temporel et **pulse par script** les mesures de temps (la date d'un devoir, par exemple). | Le potentiel natif de Stalwart de ce côté — partage, restitution, groupes — reste à explorer à fond. |
| 5 | `sis` parle à Stalwart par les mêmes canaux | Preuves de consommateurs JMAP hors webmail (`homeassistant-jmap`) ; côté hôte, le canal est le précédent `app/api/calendar-agenda/route.ts` — une route qui joint Stalwart et rend des DTO. | — |
| 6 | Overleaf autonome | Comptes déjà dans MongoDB, créés à la première connexion ; le courtier n'étant que la porte. | — |
| 7 | Le PWA porte les écrans maison | Construction PWA en place (service worker, push relay, native). Écrans maison n'y entrent qu'en routes d'hôte — même contrainte que la ligne 1. | — |
| 8 | Rôles SIS, inconnus de Stalwart | La plomberie de partage existe côté client (`shareWith`, `CalendarRights`). Le mapping classe SIS → structure Stalwart reste à poser. | Ce que Stalwart expose (groupes, ACL) et la restitution d'un partage (la sonde du 15 septembre, bloquée sur le second facteur du courtier). |

## 4. Les mesures restantes

1. L'empreinte de la refonte : le périmètre du socle à garder (client JMAP,
   client OIDC, PWA, interface calendrier) et ce que la refonte laisse tomber ;
   suit-on encore l'amont, et à quel rythme ?
2. L'identification écrite : le menu de connexion de l'accueil, la forme des
   sessions, la vérification des mots de passe (annuaire Stalwart ou notre
   registre), ce que `lib/oauth` du webmail garde comme client.
3. Le potentiel temporel de Stalwart : partage natif et restitution (la sonde
   du 15), groupes, et le puisage des mesures de temps par la base du SIS.

## 5. Ce qui décide

- **Q1 · L'identité — décidée** : le courtier part, le passage par
  sous-domaines aussi ; l'identification s'écrit chez nous, `mpstar.ma` seul.
  Le reste est technique (mesure 2).
- **Q2 · Le calendrier — décidée dans son principe** : le SIS crée ses
  événements en créateur, au même titre que le calendrier Bulwark, et ils sont
  partagés par nature. Ce qui reste est le travail de Stalwart (mesure 3).

## 6. Limites

Pas de code, pas de touches aux machines, aucun autre dossier de `prd` ni de
`FOUNDATIONS.md`. Produit : une décision, ou un abandon argumenté.