# 0.16 — Voir comme : les comptes de démonstration, et l'assistance

Sadik, 3 oct. 2026 (`draft.md`) : que sont devenues les fonctions
d'*impersonate* de 0.02.6 ? Les adapter à Better Auth, et poser des
**comptes de démonstration** qui laissent un superStaff voir ce que voit un
élève ou un professeur sur un écran donné — surtout pour montrer la
plateforme à la direction. L'entrée : le menu de l'avatar.

## 1. Ce que 0.02.6 est devenu

**Rien n'a été construit.** Le plan a été accordé le 29 sept., son
exécution différée ; seul le plan est au dépôt.

**Son mécanisme est mort avec 0.15.** Il ouvrait chez Stalwart la session de
la cible avec le mot de passe de `sisadmin@` (`cible%sisadmin@mpstar.ma`,
permission `impersonate`). Depuis 0.15, Stalwart a pour annuaire l'OIDC du
socle : `sisadmin@` n'y a plus de mot de passe.

**Ce qui reste au dépôt, et n'est pas à nous** : la route amont de Bulwark
(`/api/auth/impersonate`, un jeton d'une plateforme tierce et un mot de passe
« maître » dans l'environnement). Elle est inerte ici — rien ne la configure
— et le reste : 0.02.6 l'avait écartée (§ 7), on ne la réveille pas.

## 2. Ce que 0.15 change — lu dans Better Auth 1.7.7

- **Une session au nom d'un autre** : le greffon `admin` sait la poser
  (`impersonateUser`) — une session de la cible, marquée `impersonatedBy`
  (l'identifiant de qui regarde), bornée (une heure par défaut). La colonne
  `identite.session.impersonated_by` existe déjà.
- **La porte HTTP reste fermée** : `/admin/impersonate-user` et
  `/admin/stop-impersonating` sont dans `disabledPaths` (décision 8). Ce
  blocage ne vaut que pour le routeur HTTP (`api/index.mjs`, `onRequest`) :
  le socle peut poser lui-même une telle session, **après ses propres
  contrôles** — rôle, accord, échéance.
- **La barrière du courrier devient possible.** En 0.02.6 elle n'était que
  d'interface : le navigateur parlait à Stalwart avec les identifiants de la
  session (§ 5 de 0.02.6). Depuis 0.15, il lui parle **par le relais JMAP du
  socle**. Pour une session « voir comme », le jeton Stalwart **reste au
  socle** — le relais l'ajoute lui-même — et le relais **refuse** ce qui sort
  du périmètre (courrier, contacts, fichiers personnels, agenda). Le
  navigateur ne tient rien qui ouvre la boîte de la cible.

### 2.1 Lu au lot 1 (3 oct.)

- **La session « voir comme »** se pose comme Better Auth pose la sienne
  (`plugins/admin/routes.mjs`, `impersonateUser`) :
  `internalAdapter.createSession(cible, true, { impersonatedBy, expiresAt },
  true)` — une session sans « se souvenir », qui meurt avec le navigateur ;
  la session de qui regarde se garde, signée, dans un cookie `admin_session`
  (`<jeton>:<dontRemember>`) ; la fin (`stopImpersonating`) efface la session
  de la cible et rend celle-là. Le socle reprend ce mécanisme dans **un
  greffon à lui** (`lib/identite/voir-comme.ts`), dont les deux routes
  (`/voir-comme/entrer`, `/voir-comme/sortir`) font d'abord ses contrôles.
- **Le jeton du navigateur** : le navigateur reçoit son jeton Stalwart de
  `PUT /api/auth/token` (`jetonDuSocle`) et parle au relais en `Bearer`. Le
  relais sait déjà, sans `Bearer`, signer lui-même le jeton de la session
  (`jetonPourStalwart(request.headers)`). Pour une session « voir comme » :
  `PUT /api/auth/token` rend un **jeton opaque** (que Stalwart refuse) ; le
  relais **ignore** l'en-tête du navigateur et signe le jeton de la session.
- **Ce que le SIS et le LMS demandent au JMAP depuis le navigateur** (relevé
  dans `components/{sis,lms,scan}`) : des fichiers seulement —
  `uploadBlob`, `downloadBlob`, `fetchBlob`, `fetchBlobAsObjectUrl` (les
  chemins `/jmap/upload` et `/jmap/download`). Tout le reste passe par les
  routes du socle, côté serveur. À l'ouverture, l'application lit la session
  JMAP et les identités (`Identity/get`). **La liste permise du relais** :
  la session, `Core/echo`, `Identity/get`, le téléversement et le
  téléchargement ; **refusés** : toute autre méthode (courrier, boîtes,
  contacts, agendas, fichiers à soi) et le flux d'événements. Un appel
  refusé rend une erreur JMAP `forbidden` par méthode, pas une panne.
- **La limite, dite** : un téléchargement ne se refuse pas méthode par
  méthode — il suffit de connaître l'identifiant d'un blob. Sans `Email/get`
  ni `FileNode/get`, ces identifiants ne se découvrent pas depuis le
  navigateur ; ceux du LMS arrivent par les routes du socle.
- **L'annuaire** : une personne de démonstration est une ligne de
  `personnes`, que les listes du SIS (Inscriptions, l'annuaire) liraient
  comme une autre. La migration 0095 marque donc **les classes et les
  personnes** de démonstration. Les comptes Stalwart de démonstration
  restent visibles dans l'annuaire du courrier — leurs noms disent ce
  qu'ils sont.

## 3. Tranché (Sadik, 3 oct.)

1. **Les comptes de démonstration portent des données fictives** — une
   classe à part, générée ; rien d'un vrai compte, aucune anonymisation à
   garantir.
2. **Y entrent le superStaff et l'admin**, depuis le menu de leur avatar,
   sans formalité.
3. **L'assistance sur un vrai compte se refait dans ce chantier**, adaptée à
   Better Auth : les règles de 0.02.6 (accord de la personne, lecture seule,
   trace, visibilité), plus la barrière serveur du § 2.

## 4. Les comptes de démonstration

### 4.1 Une classe à part

Une colonne **`demonstration`** sur `classes` et sur `personnes` (migration 0095, additive). La classe
« DÉMO » et tout ce qui s'y rattache (inscriptions, affectations, séances,
colles, notes, publications, cahier) **n'apparaissent dans aucun écran
réel** : ni la direction, ni l'annuaire du SIS, ni les relevés, ni les
rappels du soir. La règle se tient **à la portée** (`porteeDeLaPersonne`) :
qui tient le temps voit toutes les classes *sauf* la démonstration ; un
compte de démonstration ne voit qu'elle. Les requêtes qui lisent les classes
sans passer par la portée (vingt-huit fichiers au relevé du 3 oct.) sont
reprises une à une au lot 1.

### 4.2 Les comptes et leurs données

Des comptes réels — socle et boîte Stalwart, comme tout compte — aux
adresses `demo.<role>@mpstar.ma` : un élève, un professeur, un colleur
extérieur. Leurs noms disent ce qu'ils sont (« Élève Démo »).

Un script **pose et repose** la démonstration (`scripts/demo-poser.ts`),
idempotent : la classe, une douzaine d'élèves fictifs, des professeurs, un
emploi du temps, un colloscope, des colles évaluées, des DS notés, des
entrées de cahier, des publications, un programme de colle. *Reposer*
remet tout dans l'état d'origine — après une démonstration où l'on a écrit.

### 4.3 L'entrée

Dans le menu de l'avatar, pour le superStaff et l'admin : **Voir comme ›
Élève · Professeur · Colleur**. Le socle pose une session du compte de
démonstration, marquée de qui regarde ; **un bandeau** le dit, et
**Terminer** rend sa propre session.

Dans la démonstration, **on écrit** : les données sont fictives, et montrer
la publication d'un cours ou la saisie d'une note fait partie de la
démonstration. Le périmètre est celui de l'assistance (§ 5.4) : SIS et LMS ;
un compte de démonstration n'écrit à personne hors de la démonstration.

## 5. L'assistance sur un vrai compte

### 5.1 L'accord

Celui qui signale un problème **ouvre lui-même** un accès d'assistance,
depuis son menu de compte : une durée (une heure par défaut, un jour au
plus), l'échéance affichée, *Retirer* à tout moment. L'accès se note en
base (`identite.assistances`), tracé.

### 5.2 La porte

Tant qu'un accès est ouvert, et seulement alors, l'**admin** choisit *Voir
comme* sur la fiche de la personne (SIS › Inscriptions). Le serveur refuse
sinon, quoi que dise l'écran. Il pose la session de la cible, marquée de
l'admin, **bornée par l'échéance de l'accord** ; le retrait de l'accord la
ferme. Le bandeau et *Terminer*, comme pour la démonstration.

### 5.3 La lecture seule

Toute route d'écriture du SIS et du LMS refuse une session d'assistance : la
garde la reconnaît à `impersonatedBy`, hors démonstration. Sinon la trace
attribuerait à la personne ce que l'admin aurait fait.

### 5.4 Le périmètre, tenu au serveur

- **Le jeton Stalwart ne quitte pas le socle** : la route qui le remet au
  navigateur (`/api/auth/token`) n'en remet pas pour une session « voir
  comme » ; le relais JMAP l'ajoute lui-même.
- **Le relais ne laisse passer que ce que le SIS et le LMS emploient** — la
  liste se lit au lot 1, dans le code, méthode par méthode — et refuse le
  reste : courrier, contacts, agenda personnel, fichiers à soi.
- **Le rail** ne montre que SIS et LMS.

### 5.5 La trace, et ce que la personne en voit

Ouverture et fin dans `traces`, au nom de qui regarde, la cible nommée. Le
menu de la personne montre l'accès en cours ; *Ma fiche* garde les sessions
ouvertes sur son compte — quand, par qui, combien de temps.

## 6. Ce qu'on ne fait pas

- **Pas de mot de passe « maître »**, ni la route amont de Bulwark.
- **Pas d'assistance pour un autre rôle que `admin`** : le superStaff entre
  dans la démonstration, pas dans le compte d'un autre.
- **Pas d'écriture au nom d'autrui** dans l'assistance, même pour réparer.
- **Pas de copie d'un vrai compte** dans la démonstration.

## 7. Les lots

| lot | ce qui se montre |
| --- | --- |
| 0 — le plan | ce document |
| 1 — la documentation | Better Auth 1.7.7 : la session posée par le socle (`internalAdapter`, `impersonatedBy`, échéance, fin) ; les méthodes JMAP que le SIS et le LMS emploient depuis le navigateur ; les vingt-huit lectures de classes hors portée |
| 2 — la classe à part | migration 0095 ; la démonstration absente des écrans réels, et seule visible des comptes de démonstration |
| 3 — les données | `scripts/demo-poser.ts` : les comptes, la classe, ses données ; *reposer* |
| 4 — voir comme | la session posée par le socle, le bandeau, *Terminer* ; l'entrée dans le menu de l'avatar (superStaff, admin) |
| 5 — la barrière | le jeton au socle, le relais borné, le rail SIS et LMS |
| 6 — l'accord | *Autoriser l'assistance* dans le menu de compte ; `identite.assistances` (migration 0096) |
| 7 — l'assistance | *Voir comme* sur une fiche (admin, accord ouvert) ; la lecture seule ; la fin à l'échéance ou au retrait |
| 8 — la trace | ouverture et fin tracées ; *Ma fiche* garde les sessions ouvertes sur soi |
| 9 — FOUNDATIONS et recette | l'amendement de la décision 8 ; téléphone et poste ; la barrière éprouvée de l'extérieur |

## 8. L'amendement de la décision 8

> Sauf **voir comme** : l'admin peut voir le socle *comme* un compte qui le
> lui a permis, pour comprendre ce qu'il signale — tracé, visible de la
> personne, borné dans le temps, en lecture seule, et **sans accès au
> courrier, aux contacts ni aux fichiers personnels, refusé au serveur**. Les
> comptes de démonstration, qui ne portent le contenu de personne, s'ouvrent
> au superStaff et à l'admin sans formalité.

## 9. Recette de l'agent (3 oct., en ligne)

Migrations 0095 et 0096 passées (additives, sauvegarde d'abord), puis la
bascule ; la démonstration posée (`scripts/demo-poser.ts --poser`) :
80 séances, 45 colles évaluées, 24 notes de DS, 8 entrées de cahier, un
programme de colle, 17 personnes fictives. Trois comptes jetables
(superStaff, admin, élève), détruits et recomptés ; téléphone émulé
(iPhone 13) et poste. 48 contrôles, tous passés :

| | |
| --- | --- |
| écrans réels | SIS › Classes, les personnes, le LMS de la direction : ni DÉMO, ni personne fictive |
| l'entrée | *Voir comme › Élève · Professeur · Colleur* dans le menu de l'avatar ; le bandeau ; le menu montre le compte regardé ; rien ne déborde |
| le rail | SIS et LMS seulement |
| la barrière | le navigateur ne tient qu'un jeton opaque ; présenté à Stalwart en direct → 401 ; `Mailbox/get`, `Email/query` refusés au relais ; pas de connexion OIDC (l'atelier) au nom de qui l'on regarde |
| la démonstration | le professeur de démonstration ne voit que DÉMO, et y écrit |
| *Terminer* | rend la session de qui regardait |
| l'assistance | sans accord, l'admin n'entre pas ; le superStaff jamais ; l'admin entre tant que l'accord court ; toute écriture refusée (`lecture_seule`) ; l'admin ne prolonge pas l'accord ; le courrier refusé au relais ; le retrait ferme la session aussitôt ; l'élève lit l'historique, ouverture et fermeture |

Corrigé en chemin : *Terminer* sans corps JSON (415) ; le menu gardait le
nom de qui regardait (les états du navigateur se vident désormais avant
de partir) ; la démonstration et les contraintes de la base ; *reposer*
après un usage réel ; la fermeture par retrait, non tracée.

Reste : une démonstration par Sadik, et une assistance sur un vrai compte
qui l'aura permis.
