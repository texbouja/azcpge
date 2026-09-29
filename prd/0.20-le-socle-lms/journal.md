# Journal — 0.20, le socle LMS

## 23 sept. 2026 — ouverture

**Question (lecture du draft).** « LMS reprend la division écran de LMS » :
lu comme « de SIS » — coque, rail, barre latérale de `components/sis/sis-app.tsx`.
Plan § 6 écrit sur cette lecture. À confirmer.

**Contradiction.** Le draft renvoie les colles à « un chantier à part » ;
`prd/0.06-les-colles/` est déjà ouvert (draft, journal, pas de plan) dans la
suite ordinaire. Question posée au plan § 10.5.

**Chemin écarté — le compte de groupe de la classe comme stockage des pièces.**
Mesuré (groupe jetable, deux élèves membres, un professeur non membre) : le
compte de groupe figure dans la session des membres (`isPersonal: false`,
`isReadOnly: false`) ; un membre y crée un `FileNode`, un autre membre le
voit et le **détruit** ; le non-membre reçoit `forbidden` (« You do not have
access to account »). Aucune ACL ne protège un membre d'un autre.

**Mesure retenue — dossier du professeur partagé en lecture.** `shareWith`
`{<groupe>: mayRead}` et `{<compte nommé>: mayRead}` sur le dossier de
publication : le `FileNode` enfant est lisible (`myRights.mayRead` hérité),
le blob se télécharge par le `downloadUrl` de la session sur l'`accountId` du
professeur (200) ; `FileNode/set destroy` → `forbidden`.

**Contradiction (outillage).** `admin@mpstar.ma` ne peut accorder ni le rôle
`superStaff` (`n`) ni le rôle `Default` des groupes (`forbidden`, « not
authorized to grant permissions »). Les épreuves emploient donc un groupe sans
rôle et un compte « direction » sous `tutor` ; le partage nominatif ne dépend
pas du rôle.

**Incident d'épreuve, réparé.** Un lot `x:Account/set create` partiellement
refusé a laissé trois utilisateurs et un groupe `epreuve-lms-*` : le script ne
retenait les identifiants qu'en cas de succès total. Détruits aussitôt,
annuaire recompté à 246, aucun `epreuve`. Le script retient désormais les
créations partielles.

## 23 sept. 2026 — draft remanié par Sadik, plan repris

**Question → réponse.** `admin` voit-il le LMS ? Sadik : « admin voit tout, au
delà même de ce que voit superstaff ». Plan § 5 : lecture totale et trois
gestes d'administration proposés ; leur liste reste à valider (§ 12.7).

**Contradiction — l'archive contre les groupes de classe.** Le draft remanié
demande que l'élève revienne aux documents tout le cursus. `lib/sis/poussee.ts`
pose `memberGroupIds = {<groupe de la classe courante>: true}` : l'ensemble
est **remplacé** à chaque poussée, l'élève sort du groupe de l'an passé. Un
partage au groupe `mpsi1` suit donc la promotion suivante. Plan § 8 : groupes
de promotion ajoutés sans retrait, à mesurer.

**Contradiction — l'archive contre le stockage chez le professeur.** La voie
retenue à l'ouverture (Files du professeur) perd les pièces à la fermeture du
compte. Plan § 8 : fonds par matière (compte de groupe réservé aux
professeurs), à mesurer au lot 1 — partage d'un nœud du fonds à un groupe
tiers, lecture élève, aperçu du socle sur un compte de groupe.

**Contradiction — la sauvegarde.** `/opt/sauvegardes` ne porte que des
archives Stalwart manuelles (dernière : 15 sept., `stalwart-avant-maxshares`) ;
la crontab d'`ubuntu` n'a que la veille de Stalwart. Celle de `root` n'est pas
lisible d'ici. Plan § 10 : sauvegarde planifiée, condition de mise en service.

## 23 sept. 2026 — réponses de Sadik au § 12

**Questions → réponses.** DS et DL : deux catégories de plus. Programmation
d'une publication et ajout de pièces après coup : souhaités. Annonces : par
les notifications de 0.04.2 (courrier) ; commentaires : chantier à part.
Droits lecture/écriture par publication : « si possible ». Promotions : leur
nombre vient des données, pas du code. Colles : chantier LMS, évaluations en
base, lues dans un écran SIS. Gestes d'`admin` : validés.

**Contradiction — programmation contre FOUNDATIONS.** Publier à heure fixe
= partager le dossier sans geste humain = minuteur tenant les droits de
l'auteur ; décisions 6 et 8 l'excluent. Partager tôt et cacher au LMS fuit
par Files. Plan § 9 : geste de l'auteur, ou clé déléguée restreinte (doc
v0.16.19 puis mesure) avec amendement de FOUNDATIONS.

**Contradiction — droits par publication contre fonds par matière.** Mesure
du 23 sept. : dans un compte de groupe, un membre détruit le nœud d'un autre
sans partage posé. Un fonds ne tient donc pas l'écriture réservée ; le LMS
peut la restreindre, Files non. Plan § 8 : à mesurer si un `shareWith` sur
un nœud du fonds restreint un membre ; sinon choix fonds / Files de l'auteur.

## 23 sept. 2026 — second passage de Sadik

**Question → réponse (programmation).** Sadik : le besoin du projet décide,
dans ce que le système permet ; FOUNDATIONS suit. Programmer est livré
automatique. Doc de la version posée : `stalwart-cli describe AppPassword` /
`ApiKey` — `permissions` (méthodes JMAP, dont `jmapFileNode*`), `expiresAt`,
`allowedIps`. Voie retenue : `AppPassword` de l'auteur, restreint, créé à la
programmation. `describe CredentialPermissions` → objet inconnu du CLI : la
forme exacte de `permissions` reste à lire avant la mesure.

**Question → réponse (arborescence).** Sadik : le LMS tient
`<Matière>/<Catégorie>/<Publication>` dans Files ; accès entre professeurs
par dossier de matière ; à défaut, groupes classe-matière-année. Proposé
(plan § 8) : compte de groupe `lms`, `admin` seul membre, porteur de
l'arborescence — continuité sans compte personnel, aucun droit par
appartenance pour les professeurs.

**Chemin écarté — révélation d'une pièce par un geste de l'auteur à l'heure
dite.** Tenait FOUNDATIONS tel qu'écrit ; écarté par Sadik : le besoin est
une publication automatique.

## 23 sept. 2026 — troisième passage de Sadik

**Chemin écarté — l'accès entre professeurs par dossier de matière.** Proposé
au passage précédent (partage du dossier de matière à tous ses professeurs,
écriture croisée). Refusé par Sadik : contraire à la tradition, un professeur
a ses propres documents. Le partage entre collègues passe par des espaces
communs (banque de planches de colles, DS communs).

**Question → réponse.** Groupes demandés : élèves par niveau (`mp@`,
`mpsi@`), professeurs par matière et niveau (`math-mp@`…), tous les
professeurs (`profs@`). `superStaff` voit ce qui est publié dans ses groupes ;
`admin` aussi, sans jamais apparaître à l'écran. Plan § 8 : `admin` lit par
appartenance au compte `lms` (aucun `shareWith` visible), à mesurer.

**Questions posées (plan § 13).** Année dans les groupes de niveau d'élèves
(même rotation que les groupes de classe, voir l'entrée « l'archive contre les
groupes de classe ») ; périmètre exact de `superStaff` ; documents dans le
compte `lms` plutôt que dans le Files personnel.

## 23 sept. 2026 — confirmations de Sadik

**Questions → réponses.** Groupes de niveau d'élèves annuels : `mpsi2026@`,
nommés par l'année de rentrée. `superStaff` voit ce que voient les élèves ;
espaces entre professeurs privés — les DS à venir y sont confidentiels, même
pour la direction. Compte `lms` : retenu (« meilleur modèle »), conséquences
à moyen terme écrites au plan § 8.

**Contradiction (nommage).** La forme `mpsi2026` appliquée aux promotions
donnerait `mpsi12026` (MPSI 1, 2026) : illisible et ambigu. Les promotions
gardent le tiret, `mpsi1-2026@`. À signaler à Sadik si la forme lui importe.

**Relevé sur l'instance.** `stalwart-cli get Sharing` : `maxShares: 32` par
élément partagé, `allowDirectoryQueries: No`. Sans effet sur les partages par
groupe ; borne un partage nominatif.

## 24 sept. 2026 — lot 1, la mesure

Comptes `epreuve-l1-*` (4 groupes sans rôle, 7 utilisateurs `tutor`/`eleve`),
détruits en fin de script ; annuaire recompté à 246, aucun `epreuve`. Script
lancé en tmux (attente d'expiration de clé). 29 constats sur 30 conformes au
plan (§§ 8, 9).

**Contradiction — l'annonce à l'adresse d'un groupe.** Groupe sans rôle :
rejet `550 5.5.0 This account is not authorized to receive email` (DSN chez
l'expéditeur, `EmailSubmission` pourtant `250 Queued`). Groupe avec
`permissions: {"@type":"Merge","enabledPermissions":{"emailReceive":true}}`
(accordable par `admin@`) : livré dans la boîte **du compte de groupe**
(visible par le membre via le compte partagé), rien dans sa boîte propre →
pas de push. Plan § 3 : l'annonce part à l'adresse de chaque élève.

**Relevé — clé déléguée.** `x:AppPassword/set` par le compte lui-même (le rôle
`User`, hérité par tous les rôles maison, porte `sysAppPasswordCreate`).
`Replace` avec `authenticate` + trois `jmapFileNode*` suffit. Authentification
en Basic `adresse:secret` (200) ; Bearer `secret` → 401.

**Contradiction — l'aperçu de Files sur un compte partagé.**
`stores/file-store.ts` (`downloadResource`, `getImageUrl`, `getFileContent`)
n'envoie pas `ownerAccountId` à `getBlobDownloadUrl` / `fetchBlob` : le blob est
cherché dans le compte principal. Défaut du fork, hors 0.20 ; le LMS passe
`accountId`.

**Contradiction — `sisadmin@` sans second facteur.** Une credential
`Password`, sans `otpAuth`. Condition de mise en service (plan § 8).

**Relevé — droits Stalwart des rôles maison.** `superStaff` (`n`, hérite de
`staff`, `User`) porte `sysAccountCreate`/`sysAccountUpdate` : il peut tenir les
groupes au lot 2. `admin@` ne peut accorder ni `Default` ni `superStaff`.

## 24 sept. 2026 — lot 2, l'annuaire

**Contradiction (nommage).** Niveaux en base : `MPSI`, `MP`, `ECS1`, `ECS2` ;
ECS1 est seule de son niveau. Tiret partout → promotion et niveau tous deux
`ecs1-2026`. Retenu : promotion avec tiret (`ecs1-2026`), niveau sans
(`ecs12026`, forme de Sadik) — distincts dans tous les cas. Matière-niveau
nommée par le nom court en base (`Maths` → `maths-mp`, Sadik écrivait
`math-mp`).

**Contradiction — la poussée cherchait la classe par son nom.** `MP*` →
`mp*` ne trouvait pas le groupe `mps` (`groupe_absent` en silence). La
résolution passe désormais par `classes.adresse_groupe` (0017).

**Relevé — application.** `scripts/poser-les-groupes-lms.ts --appliquer`
sous `admin@` : 46 groupes créés (dont `lms`), 231 appartenances écrites,
aucune perdue (comparé à un relevé `id/name/memberGroupIds` pris avant,
scratchpad `annuaire-avant-lot2.json`). Annuaire : 292 comptes, 55 groupes.
Le script s'exécute par `npx tsx` pour importer les règles du socle au lieu
de les recopier (précédent `basculer-roles.mjs`, qui recopiait `roleMetier`).

## 24 sept. 2026 — lot 3, la migration en ligne

**Relevé.** 0047 éprouvée d'abord dans une transaction annulée sur la base
réelle (6 catégories, 8 lignes RBAC, `to_regclass` nul après `ROLLBACK`),
puis passée par `scripts/migrer-sis.mjs --appliquer` après la bascule, base
jointe par l'IP du conteneur sur `sis_default` (précédent 0.04). Sauvegarde du
script : `.build/sauvegardes-sis/avant-migration-2026-09-23T22-46-03-947Z.sql`.

## 24 sept. 2026 — lot 4, la vérification sur téléphone

**Chemin écarté — vérifier avec un compte réel.** le coffre est
« un humain seulement » (`LISEZMOI.md`) ; `admin@` ne peut accorder ni
`admin` ni `superStaff`. Vérifié avec deux comptes jetables `epreuve-l4-*`
(`eleve`, `tutor`) et leurs lignes en base : une inscription en MP2, une
affectation MP2 · Éco-Droit — la seule paire libre de MP2, pour ne heurter
aucune affectation réelle (`affectations_un_professeur`). Playwright,
iPhone 13 et 1366 × 800 : barre de l'élève (MP2, ses matières), du
professeur (Mes cours, Espaces communs), tiroir, pas de défilement
horizontal. Lignes et comptes détruits ensuite ; 230 personnes, aucun
`epreuve` dans l'annuaire. La vue `consulter_tout` (direction, admin) n'a
pas pu être vue faute de rôle accordable.

## 24 sept. 2026 — lots 5 à 9, les mesures et les écarts

**Contradiction — cinq clés par compte.** `x:AppPassword/set` → `overQuota`,
« You have exceeded your quota of 5 app passwords ». Le plan § 9 prévoyait
une clé par publication programmée : tenue impossible dès la sixième. Une
clé par auteur (`lms_cles.auteur` clé primaire), prolongée par remplacement,
détruite par elle-même quand plus rien n'attend (`sysAppPasswordDestroy`
dans ses permissions ; mesuré : la clé se détruit).

**Contradiction — la borne d'adresse de la clé.** Clés à `allowedIps` unique,
essayées depuis le conteneur `azcpge` et depuis l'hôte : 169.58.239.245,
172.18.0.1, 127.0.0.1, 172.25.0.3, 172.24.0.2 — toutes refusées (401).
Stalwart ne voit pas l'adresse qu'on croit derrière nginx ; journaux vides
par `docker logs`, configuration nginx illisible d'ici. Clé bornée par ses
permissions et sa durée seulement. Plan § 9 : écart.

**Relevé.** Un professeur trouve un principal par `Principal/query`
`{filter: {email}}` malgré `allowDirectoryQueries: No` (`{name}` : rien) —
les partages se résolvent au moment d'agir, sans recopie de l'annuaire.
`FileNode/get` `ids: null` rend tout le lisible. `admin@`, non membre, lit et
crée dans `lms` (sys) : l'arborescence se pose par l'exploitation. Une clé à
permissions de courrier envoie (`bcc` reçu par l'élève dans sa boîte) ; sa
session ne publie pas de compte courrier — l'identifiant du compte sert.

**Chemin écarté — un professeur crée son propre dossier.** `mayAddChildren`
+ `mayShare` sur `professeurs/` pour `profs@` : chacun hériterait de
`mayShare` sur les dossiers de ses collègues, et pourrait se les partager
par identifiant (les identifiants de nœuds sont courts et successifs). Les
dossiers se posent par l'administration ou l'exploitation.

**Contradiction (méthode) — un commit par lot.** Les lots 5 à 9 partagent
leurs modules (`lib/lms/publications.ts` porte publier, programmer, avis,
retrait). Rangés dans le premier lot qui en a besoin : un commit
intermédiaire ne se construit pas seul ; l'état final passe les portes.

## 24 sept. 2026 — lot 10, la recette, et ce qu'elle a trouvé

**Contradiction — un partage posé coupe l'héritage.** Recette : DL programmé
jamais publié (« You are not allowed to modify this file node », chaque
minute), retrait 409. Mesuré sur un compte de groupe jetable : un sharee à
droits hérités (`TOUT` sur le dossier parent) pose une fois le `shareWith`
d'un nœud neuf ; ensuite ni lui ni sa clé ne le modifient plus — ni
reposer, ni vider (`{}`, `null`), ni renommer. Le nœud à partage propre
n'hérite plus. Même un `shareWith: null` posé à la création suffit. Remède
mesuré : le titulaire (auteur `TOUT`, et le groupe d'un espace commun) figure
dans chaque partage ; le retrait retire les lecteurs au lieu de vider ;
`confier` repose le partage de chaque publication au nom du successeur. La
permission de la clé n'était pas en cause (`davFileAcl`,
`jmapShareNotificationCreate` n'y changent rien).

**Contradiction — seize appels par requête.** `maxCallsInRequest: 16` : la
pose de l'arborescence (≈ 50 `Principal/query`) → HTTP 400. Résolution des
principaux par lots de quinze.

**Contradiction — l'heure dans le navigateur de recette.** Chromium de
Playwright affiche une publication de 02 h 43 (heure du centre) à 03 h 43 :
son ICU ignore le passage du Maroc à +0 le 20 sept. 2026, que le serveur
(Node) connaît. L'affichage passe par `Intl` du navigateur avec le fuseau du
centre en argument : juste sur un navigateur à jour, faux sur un ancien. À
reprendre si des postes du centre retardent.

**Relevé — traces.** Les gestes des comptes `epreuve-l10-*` restent dans
`traces`, table en ajout seul par déclencheur : résidu voulu, pas un oubli.

## 25 sept. 2026 — la suppression

**Contradiction — « retirer » ne supprimait rien.** Constat de Sadik : une
publication « supprimée » laisse ses pièces orphelines, et une pièce retirée
laisse du texte à l'écran. Dans le code, la corbeille de l'auteur ne faisait
que retirer le partage de lecture : la ligne, le dossier et les pièces
restaient, et la publication restait dans le fil, grisée, avec son texte et
ses pièces, sans plus de crayon ni de corbeille. En base, « Test » et
« eq diff » sont dans cet état. Le retrait d'une pièce avalait tout refus de
Stalwart et effaçait la ligne quand même : fichier orphelin dans Files.

**Question — que fait la corbeille ?** Réponse de Sadik : l'auteur
**supprime** (dossier, pièces, attente dans `À venir/<id>`, ligne) ;
l'administration **retire** la publication d'un autre ; l'auteur peut
supprimer une publication retirée. Écartés : la suppression pour tous (l'admin
détruirait le document d'un professeur), et deux gestes pour l'auteur, retirer
et supprimer, avec un « republier » à ajouter.

**Chemin écarté — purger à la lecture les pièces absentes de Files.** Une
pièce effacée directement dans Files garde sa ligne, et le fil la compte
encore. La purger quand la page ne la lit pas est faux : un collègue qui a
l'écriture sur le dossier ne lit pas `À venir`, et effacerait les pièces en
attente.

**Question — et les fichiers ?** Réponse de Sadik, le même jour : la
finalité prime. Une publication supprimée ne laisse rien dans le LMS, quoi
que fasse Stalwart ; le sort des fichiers est demandé à l'auteur pendant le
geste, et sa réponse décide — supprimés, ou gardés dans son dossier sans
partage.

**Chemin écarté — Stalwart d'abord, la ligne ensuite.** La première reprise
gardait la publication entière si Stalwart refusait la suppression, pour
qu'aucune ligne ne survive à son fichier. C'était faire passer le moyen avant
l'intention : l'auteur voyait survivre ce qu'il venait de supprimer. Un refus
se note désormais au journal du serveur, et la ligne part quand même.

**Contradiction — § 8 revu.** Le compte de ressource `lms` et la lecture de
l'admin sont abandonnés au profit du modèle Classroom/Drive : chantier 0.21.
Le dialogue de suppression des deux commits précédents n'est pas basculé.

## 29 sept. 2026 — amendement : la coque ne se recharge pas

**Contradiction — le LMS n'était pas posé comme le SIS.** § 6 promettait la
coque du SIS « trait pour trait » ; la forme y était, pas la tenue : un clic
dans la barre effaçait rail et barre sous un chargeur, le temps de relire
`/api/lms/cours`. Cause : l'état de la barre vivait dans le composant, que
Next remonte à chaque adresse. Mesure après correction (compte jetable,
lecture retardée de 800 ms, quatre navigations, téléphone et poste) : une
seule lecture, le rail jamais absent, aucun chargeur.

**Chemin écarté — sortir rail et barre dans un `layout.tsx` du LMS.** Ils
auraient survécu au remontage, mais le LMS se serait posé autrement que le
SIS et les modules Bulwark, qui tiennent tous leur coque dans le module :
une refonte pour un écart que le store corrige, et un modèle de plus.
