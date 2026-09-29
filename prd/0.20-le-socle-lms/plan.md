# 0.20 — Le socle LMS

Le premier chantier du module LMS, et celui qui ouvre sa dizaine
(`prd/README.md`).

**Ce que le LMS est pour le centre.** En prépa, le suivi se fait dans le monde
physique : DS, colles, devoirs libres. Le LMS en est le **support d'appui et
d'archive** : un professeur y dépose les énoncés, les corrigés, les cours et
les exercices ; ses élèves les consultent, et **y reviennent pendant tout
leur cursus**, de la première année à la veille des concours. Le modèle
d'écran est Google Classroom, ramené à cet usage.

## 1. De quoi un LMS de prépa a besoin — et de quoi il se passe

La réponse d'architecte, besoin par besoin. La colonne de droite dit où il se
range.

| besoin | pourquoi | où |
| --- | --- | --- |
| **publier des documents** dans un cours, rangés par catégorie | le cœur de l'usage | 0.20 |
| **l'aperçu** d'un PDF ou d'une image sans téléchargement | l'élève lit sur son téléphone | 0.20 — Files le fait déjà |
| **l'archive par année scolaire**, consultable tout le cursus | le draft : « y revenir tout au long de leur cursus » | 0.20 — décide du stockage (§ 8) |
| **la continuité** : un document survit au départ de son auteur | une archive qui dépend d'un compte personnel se perd avec lui | 0.20 — décide du stockage (§ 8) |
| **corriger une publication** : remplacer une pièce, dater la modification | un corrigé erroné se remplace sur place | 0.20 |
| **la recherche** dans les titres et descriptions | au bout de deux ans, un fil ne se parcourt plus à l'œil | 0.20 |
| **le repère « nouveau »** pour l'élève, par cours | savoir ce qui est arrivé depuis sa dernière visite | 0.20 — pour l'élève seul |
| **compléter une publication** : ajouter des pièces après coup | le corrigé rejoint l'énoncé | 0.20 |
| **programmer** une publication ou une pièce : l'énoncé avant le DS, le corrigé après | l'usage des DS le demande dès la première semaine | 0.20 — au nom de l'auteur, par une clé déléguée (§ 9) |
| **les droits d'une publication** : lecture, écriture, accordées par l'auteur | écrire à deux, ouvrir un document à un élève d'une autre classe | 0.20 (§ 8) |
| **l'annonce** : un message court aux élèves d'un cours | « un mécanisme de base pour communiquer autour » | 0.20 — un courrier du professeur à la promotion, le mécanisme de 0.04.2 |
| **prévenir** d'une nouvelle publication | l'élève ne vient pas voir tous les jours | 0.20 — le même courrier, une case à la publication |
| **commenter** une publication | discuter un document là où il est | chantier à part, exploration d'une dépendance |
| **les colles** | leur place naturelle est le LMS ; leurs évaluations se lisent dans le SIS | chantier LMS à part (§ 12) |
| **les quiz** | un objet à lui | chantier à part |
| **la boîte de dépôt** des copies | mesurée : dépôt à l'aveugle (`docs/etude-fichiers`, § 5) | chantier à part |
| **la sauvegarde** planifiée des fichiers | une archive sans sauvegarde est une promesse vide | exploitation, avant la mise en service (§ 10) |
| SCORM, xAPI, LTI | aucun contenu du centre ne se présente sous ces formes | jamais |
| progression, taux de complétion, qui a lu quoi | le suivi se fait en classe ; mesurer la lecture change la relation | jamais |
| carnet de notes, évaluation intégrée | le SIS tient les notes | jamais au LMS |
| hébergement vidéo, contenu web embarqué | exclu du premier temps par le draft ; 25 Mo par fichier | plus tard, si l'usage le demande |

## 2. Le cours, l'année, le cursus

Dans Classroom, le professeur crée une classe et y invite ses élèves. Ici le
centre sait déjà qui enseigne quoi et à qui : **le cours est l'affectation**
du SIS — une classe d'une année scolaire, et une matière. « MPSI 1 —
Mathématiques, 2026-2027 » est un cours.

- **Aucun écran pour créer un cours** : il apparaît avec l'affectation.
- **Aucune invitation** : l'inscription en classe suffit.
- **Un cours se clôt avec son année** : il passe en archive, en lecture pour
  tous, et son professeur ne peut plus y publier.
- **L'élève voit les cours de toutes les classes où il a été inscrit** : en
  MP 1, il garde sous la main ses cours de MPSI 1 de l'an passé. C'est
  l'inscription, année par année, qui en décide.
- Un professeur qui enseigne la même matière dans deux classes **publie une
  fois pour les deux**.

## 3. La publication

| champ | ce qu'il porte |
| --- | --- |
| catégorie | une de la liste (§ 4) |
| titre | court, obligatoire |
| description | texte brut, facultatif — ce que l'auteur a écrit, sans mise en forme |
| pièces | un fichier ou plusieurs ; chacune peut porter sa propre date de publication |
| cours visés | un ou plusieurs cours de l'auteur, même matière, même année |
| publication programmée | une date et une heure ; sans elles, visible aussitôt |
| droits | **lecture** : les promotions visées, et les personnes que l'auteur ajoute ; **écriture** : l'auteur, et les collègues qu'il désigne |
| prévenir | une case : un courrier part à la promotion quand la publication devient visible |
| auteur, date de publication, date de modification | posés par le serveur |

Une publication **se complète** : on y ajoute, retire ou remplace des pièces
sans la republier. Qui a l'écriture le peut.

L'auteur la **supprime** : rien n'en reste dans le LMS. Ses fichiers
suivent sa réponse, donnée dans le geste : supprimés, ou gardés dans son
dossier, sans partage, avec les pièces qui attendaient leur heure. L'administration
**retire** celle d'un autre : plus personne ne la lit, et le dossier reste à
l'auteur, qui peut ensuite la supprimer.

**L'annonce** est un courrier du professeur aux élèves d'un cours, envoyé
depuis le LMS **à l'adresse de chaque élève**, résolue par le SIS. Mesuré au
lot 1 : un courrier adressé à un groupe arrive dans la boîte **du compte de
groupe**, pas dans celle de l'élève, et ne réveille donc pas son téléphone.
L'annonce vit dans les boîtes aux lettres, comme toute notification du socle
(0.04.2) : le LMS ne la garde pas.

## 4. Les catégories

**Cours, Exercices, DS, DL, Sujets de synthèse, Sujets de concours**, dans
cet ordre, écrites en base par la migration ; `admin` en tient la liste
ensuite. Le fil d'un cours se filtre par catégorie.

## 5. Qui voit quoi

| rôle | ce qu'il voit | ce qu'il fait |
| --- | --- | --- |
| `staff` | rien — pas d'entrée LMS | — |
| `tutor` | ses documents, ses cours de l'année et des années passées, les espaces communs de ses groupes | publie ses documents dans ses cours de l'année ; écrit dans les espaces communs de ses groupes ; supprime ce qu'il a publié |
| `eleve` | les cours de toutes ses classes, année par année | lit |
| `superStaff` | ce qui est publié aux groupes, toutes années | lit |
| `admin` | tout, y compris les documents non publiés — **sans jamais apparaître** dans un partage ni une liste | et administre : retirer toute publication, confier les documents d'un professeur qui part, tenir la liste des catégories |

**La barre latérale se monte selon le rôle :**

- **professeur** : ses cours de l'année ; ses espaces communs (sa matière
  à son niveau, tous les professeurs) ; une section repliée pour les années
  passées ;
- **élève** : les matières de sa classe ; une section par année antérieure ;
- **superStaff, admin** : une section par classe, les matières dedans ; un
  choix d'année en tête.

Les droits suivent le modèle du SIS : l'écran s'ouvre par le RBAC d'écran, le
périmètre se calcule côté serveur à partir des affectations et des
inscriptions, et **ce qui est hors de portée répond introuvable**.

## 6. L'écran

**La charte est celle du site.** Le module reprend la coque du SIS : rail des
applications, barre latérale au code visuel de Mail, barre du haut du
courrier. Rien n'y explique ce qu'il fait (`AGENTS.md`) : des intitulés, des
boutons, une infobulle au besoin.

- **Le fil** : une ligne par publication — catégorie, titre, date, nombre de
  pièces, repère « nouveau ». Les catégories en tête, en filtres ; un champ
  de recherche.
- **La publication** : titre, catégorie, description, puis les pièces. Un PDF
  ou une image s'ouvre dans l'aperçu de Files ; le reste se télécharge.
- **Publier** : cours visés, catégorie, titre, description, pièces par
  glisser-déposer ou sélection.

Chaque écran est vérifié sur téléphone avant d'être dit livré.

## 7. Le repère « nouveau »

La base garde, **pour chaque élève et chaque cours, le moment de sa dernière
visite**, et rien d'autre. Le fil marque ce qui est arrivé depuis, la barre
latérale en porte le compte. Ni le professeur ni la direction ne lisent cette
donnée : elle sert l'élève seul.

## 8. Où vivent les pièces

**Mesuré le 23 sept.** sur des comptes jetables, détruits ensuite :

| voie | constat |
| --- | --- |
| dossier du professeur, partagé en lecture à un groupe | l'élève voit et télécharge (200) ; il ne peut ni supprimer ni modifier. Idem pour un partage à un compte nommé |
| compte de groupe dont les élèves sont membres | tout membre y écrit et **supprime les fichiers des autres** ; un non-membre n'y accède pas |

**Deux contraintes de l'archive, qui écartent le montage le plus simple :**

1. **Les groupes de classe tournent chaque année.** La poussée du SIS remplace
   le groupe d'un élève à sa réinscription (`lib/sis/poussee.ts`). Un
   document partagé à `mpsi1` en 2026 serait lu par les MPSI 1 de 2027, et
   plus par ceux à qui il était destiné.
2. **Un compte personnel part avec son titulaire.** Des pièces rangées dans le
   Files du professeur disparaissent de l'archive quand son compte se ferme.

**Un professeur a ses propres documents** (Sadik, 23 sept.) : c'est la
tradition du métier, et le modèle s'y range. Le partage entre collègues
existe, mais dans des **espaces communs** nommés, jamais par défaut — une
banque de planches de colles, un DS commun à plusieurs classes d'un niveau.

**Les groupes Stalwart**, tous tirés des données du SIS, aucun écrit dans le
code :

| groupe | membres | tenu par |
| --- | --- | --- |
| **promotion** — `mpsi1-2026@` | les élèves d'une classe une année ; le tiret sépare le numéro de la classe de l'année, que `mpsi12026` confondrait | la poussée d'inscription, qui l'ajoute sans retirer les précédentes |
| **niveau** — `mpsi2026@`, `mp2026@` | les élèves de toutes les classes d'un niveau, une année — nommée par l'année de rentrée | la poussée d'inscription, qui l'ajoute sans retirer les précédents |
| **matière et niveau** — `math-mpsi@`, `math-mp@` | les professeurs d'une matière à un niveau | le geste d'affectation |
| **professeurs** — `profs@` | tous les professeurs | le geste d'affectation |
| **direction** — `direction@` | les comptes `superStaff` | la poussée des rôles |

Les droits entre professeurs passent **par l'appartenance à ces groupes**, et
non par des partages à reposer : quand une affectation change, le groupe
change, et l'accès suit.

**L'arborescence, tenue par le LMS dans un compte de ressource `lms`** —
compte de groupe dont `admin` est le seul membre :

```
lms/
  professeurs/<professeur>/<Matière>/<Catégorie>/<Publication>/
  communs/<matière>-<niveau>/<Catégorie>/<Publication>/
  communs/professeurs/<Catégorie>/<Publication>/
```

| dossier | partagé à | droits |
| --- | --- | --- |
| `professeurs/<professeur>` | ce professeur seul | tous : ses documents, qu'il partage à qui il veut |
| `communs/<matière>-<niveau>` | le groupe `math-mpsi@`… | écriture : l'espace commun d'une matière à un niveau |
| `communs/professeurs` | `profs@` | écriture : l'espace de tous |
| une publication | les groupes visés — promotions, niveau — et `direction@` | lecture, posée **au moment où elle devient visible** : les élèves et la direction l'obtiennent ensemble |

**`superStaff` voit ce que voient les élèves** (Sadik, 23 sept.) : ce que les
professeurs ont publié, rien d'autre. Les dossiers personnels et les espaces
communs restent privés aux professeurs : on y prépare les DS, données
confidentielles que la direction elle-même ne lit pas avant l'heure de
l'épreuve. Une publication programmée ne s'ouvre à `direction@` qu'à son
heure.

**Pourquoi un compte de ressource** plutôt que le Files personnel du
professeur : ses documents restent les siens par les droits, et survivent à
son départ — `admin` les confie alors à un successeur ou les laisse en
archive. **Et `admin` lit tout sans apparaître** : il tient ses droits de son
appartenance au compte `lms`, jamais d'un partage, et un partage est la seule
chose qu'un professeur voit dans Files.

**Ce que ce choix engage à moyen terme** — retenu par Sadik comme le meilleur
modèle, ses conséquences sont les suivantes :

- **un seul compte porte tout le fonds** : sa sauvegarde est celle du LMS
  entier (§ 11), et son quota se surveille en un point ;
- **`admin` lit tout, DS à venir compris** : `sisadmin@` devient le compte le
  plus sensible du centre, et son second facteur une condition de mise en
  service. **Relevé le 24 sept. : il n'en a pas** — une seule credential, un
  mot de passe ;
- **dans Files, le professeur trouve ses documents LMS sous le compte `lms`**,
  à côté de son propre espace, et de même dans un client WebDAV ;
- **un départ ne coûte rien** : confier les documents, c'est changer le
  partage d'un dossier ;
- **32 destinataires au plus par élément partagé** (`Sharing.maxShares`, lu
  sur l'instance) : les groupes restent loin de cette limite, mais un
  document ouvert à des personnes une à une s'y heurte ;
- **le chemin inverse reste ouvert** : rapatrier les documents d'un
  professeur dans son Files personnel est une copie entre comptes, à mesurer
  le jour où on en aurait besoin.

**Mesuré au lot 1** (24 sept., comptes jetables détruits, annuaire recompté) —
tout le montage tient :

| constat | résultat |
| --- | --- |
| `admin`, membre de `lms`, pose l'arborescence et ses partages | oui |
| `admin` lit tout, publié ou non | oui |
| `admin` absent de tout partage visible d'un professeur, et du principal `lms` | oui |
| un professeur crée catégories, publications et pièces sous son dossier (blob de son propre compte) | oui |
| il partage à son tour une publication à une promotion et à `direction@` | oui |
| un collègue ne voit rien de son dossier | oui |
| un membre de `math-mpsi@` écrit dans l'espace commun, un autre membre le lit | oui |
| un professeur d'une autre matière, et la direction, ne voient pas l'espace commun | oui |
| l'élève de la promotion lit et télécharge ; ne renomme ni ne supprime | oui |
| l'élève et la direction ne voient pas une publication non encore partagée | oui |
| un élève hors promotion ne voit rien | oui |
| un élève retiré du groupe perd l'accès aussitôt | oui |

**L'aperçu** : le client JMAP du socle sait télécharger une pièce d'un autre
compte (`getBlobDownloadUrl(…, accountId)`), mais le magasin de Files ne lui
passe pas le compte du fichier (`stores/file-store.ts`, aperçu et
téléchargement). Les écrans du LMS passent le compte `lms` ; le défaut de
Files sur les fichiers partagés se traite à part.

## 9. La programmation

**Programmer une publication est un besoin des professeurs**, et 0.20 le
livre (Sadik, 23 sept.) : l'énoncé part à l'heure du DS, le corrigé à la
fin de l'épreuve.

**Programmer est un geste de l'auteur, dont l'effet est différé.** Le socle
l'exécute à l'heure dite **au nom de l'auteur**, avec une clé que celui-ci lui
délègue au moment de programmer. La version posée de Stalwart le permet :
l'objet **`AppPassword`** (`stalwart-cli describe AppPassword`) porte

| champ | ce qu'on y met |
| --- | --- |
| `permissions` | les seules méthodes de fichiers (`jmapFileNodeGet`, `jmapFileNodeUpdate`…) : la clé ne lit ni courrier ni agenda |
| `expiresAt` | peu après l'heure programmée : la clé meurt avec sa tâche |
| `allowedIps` | l'adresse du socle : la clé ne sert nulle part ailleurs |
| `description` | la publication qu'elle sert |

À l'heure dite, le minuteur du socle pose le partage de lecture sur le dossier
de la publication, puis la clé expire. Aucun compte de service ; chaque
publication programmée garde un auteur.

**Mesuré au lot 1** : un professeur crée sa propre clé (`x:AppPassword/set`,
permissions `Replace` : `authenticate`, `jmapFileNodeGet`, `jmapFileNodeQuery`,
`jmapFileNodeUpdate`). Elle s'emploie en **Basic, sous l'adresse du
professeur** (Bearer : 401). Elle pose le partage d'une publication, et
l'élève lit aussitôt ; elle est refusée sur le courrier, à la suppression,
hors de l'adresse permise et après son expiration.

`FOUNDATIONS.md` suit : sa décision 8 écartait le minuteur pour l'intention
de la scolarité ; elle s'amende pour dire qu'un geste peut porter une
échéance.

## 10. La base

Les tables du LMS vivent dans la base du SIS, comme le prévoit
`FOUNDATIONS.md` : catégories, publications, cours visés, pièces, droits,
programmation, dernières visites. Le RBAC d'écran du LMS s'écrit dans la même table que celui du SIS,
sous des écrans qui lui sont propres.

La migration est **additive**. Elle passe à part du déploiement, par
`scripts/migrer-sis.mjs` : le code qui tolère l'absence des tables part
d'abord, le module reste éteint, puis on migre.

## 11. Exploitation

- **La sauvegarde de Stalwart devient une condition de mise en service.**
  Aujourd'hui elle est manuelle : dernière archive le 15 sept., aucune tâche
  planifiée visible. L'archive du LMS en dépend entièrement.
- **Le quota.** Aucun n'est posé (`docs/etude-fichiers`, § 6). Il se pose
  sur le compte `lms`, qui porte toutes les pièces (§ 8).
- **25 Mo par fichier** suffisent aux énoncés et aux scans ; la limite reste
  celle de Stalwart.

## 12. Les lots

Un commit par étape ; chaque lot se montre en ligne par `scripts/bascule.sh`.

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | compte `lms`, dossiers personnels et espaces communs, partage en cascade, invisibilité d'`admin`, `AppPassword` restreint, courrier à une adresse de groupe — sur comptes jetables ; §§ 8 et 9 confirmés ou repris |
| 2 — l'annuaire | compte `lms` et groupes de l'année créés depuis les données ; la poussée et le geste d'affectation les tiennent |
| 3 — la base | tables, catégories, RBAC ; migration passée |
| 4 — la coque | l'entrée LMS, la barre latérale selon le rôle et l'année |
| 5 — publier | l'arborescence, publier, compléter, accorder des droits |
| 6 — programmer | la clé déléguée, le minuteur, la publication à l'heure dite |
| 7 — consulter | le fil, les filtres, la recherche, la page, l'aperçu, le repère « nouveau » |
| 8 — communiquer | l'annonce et l'avis de publication, par courrier |
| 9 — retirer, administrer | l'auteur retire ; `admin` retire, confie, tient les catégories |
| 10 — recette | un compte de chaque rôle, sur téléphone et sur poste |

Le lot 2 touche l'annuaire de production et la poussée du SIS : il se passe
seul, après accord sur le § 8.

## 13. À trancher

**Tranché le 23 sept.** — DS et DL rejoignent les catégories ; la
programmation et le complément d'une publication entrent dans 0.20 ; les
annonces passent par le courrier (0.04.2), les commentaires restent un
chantier à part ; les droits par publication sont souhaités ; le nombre de
promotions suit les données ; les colles deviennent un chantier LMS dont les
évaluations se lisent dans un écran du SIS ; les gestes d'`admin` sont
validés.

**Tranché le 23 sept., troisième passage** — un professeur a ses propres
documents ; le partage entre collègues passe par des espaces communs et des
groupes ; les groupes d'élèves portent l'année de rentrée (`mpsi2026@`) ;
`superStaff` voit ce que voient les élèves, et les espaces entre professeurs
lui restent fermés ; `admin` lit tout sans apparaître ; les documents vivent
dans le compte `lms`.

**Lot 1 clos le 24 sept.** : les §§ 8 et 9 tiennent tels qu'écrits. Deux
conditions de mise en service en sortent — le second facteur de `sisadmin@`,
la sauvegarde planifiée de Stalwart (§ 11).

## 14. État au 24 sept. 2026

**Livré et en ligne** : les lots 1 à 10. L'annuaire porte le compte `lms` et
les groupes de l'année (46 groupes, 231 appartenances) ; l'arborescence
porte le dossier de 33 professeurs et 31 espaces communs ; les migrations
0047 et 0048 sont passées. La recette sur une classe et des comptes
jetables — publier, programmer une publication et une pièce, lire,
télécharger, repère « nouveau », annonce et avis reçus, retrait — passe en
entier, sur téléphone et sur poste.

**Ce qui a changé en route**, et que le journal détaille :

- **une clé par auteur**, et non par publication : Stalwart n'en accorde que
  cinq par compte ; elle n'est pas bornée par adresse, aucune ne tenait ;
- **le titulaire figure dans chaque partage** : un nœud qui porte son
  propre partage cesse d'hériter de celui de son parent ;
- **l'annonce part à chaque élève**, et non à l'adresse du groupe ;
- **les dossiers se posent par l'administration ou l'exploitation** : un
  professeur n'a aucun droit à la racine du compte `lms`.

**Reste avant la mise en service** :

- le second facteur de `sisadmin@`, qui lit tout, DS à venir compris ;
- la sauvegarde planifiée de Stalwart, dont l'archive dépend ;
- la vue de la direction et de l'administration, sur un compte réel —
  aucun compte jetable ne peut porter ces rôles ;
- l'aperçu de Files lui-même sur les fichiers partagés (hors 0.20).

## 15. Amendement du 29 sept. 2026 — la coque ne se recharge pas

**Un clic dans le LMS ne touche ni au rail ni à la barre** (Sadik) — comme
dans les modules Bulwark et le SIS. Next remonte le module à chaque
changement d'adresse ; le SIS n'en laisse rien voir parce que sa session
vit dans un store (`stores/sis-store.ts`). Le LMS gardait la sienne — la
barre, `GET /api/lms/cours` — dans le composant : chaque clic la perdait,
et un chargeur plein écran recouvrait rail et barre le temps de la relire.

Elle vit désormais dans `stores/lms-store.ts` : lue **une fois par compte**,
relue sans s'effacer après une écriture (publier, régler les catégories,
former une activité), et l'année regardée survit au clic. Pas de refonte :
la coque, les routes et les écrans restent ceux de § 6.

Au passage, § 14 disait qu'« aucun compte jetable ne peut porter » les rôles
de la direction et de l'administration : c'est vrai d'`admin@`, bridé par
décision (0.02), pas de `sisadmin@`, qui les crée.
