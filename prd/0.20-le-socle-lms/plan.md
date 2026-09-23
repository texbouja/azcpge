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
| **programmer** une publication ou une pièce : l'énoncé avant le DS, le corrigé après | l'usage des DS le demande dès la première semaine | 0.20 — se heurte au minuteur (§ 9) |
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

**L'annonce** est un courrier du professeur aux élèves d'un cours, envoyé
depuis le LMS à l'adresse de la promotion. Elle vit dans les boîtes aux
lettres, comme toute notification du socle (0.04.2) : le LMS ne la garde pas.

## 4. Les catégories

**Cours, Exercices, DS, DL, Sujets de synthèse, Sujets de concours**, dans
cet ordre, écrites en base par la migration ; `admin` en tient la liste
ensuite. Le fil d'un cours se filtre par catégorie.

## 5. Qui voit quoi

| rôle | ce qu'il voit | ce qu'il fait |
| --- | --- | --- |
| `staff` | rien — pas d'entrée LMS | — |
| `tutor` | ses cours, de l'année et des années passées | publie dans ses cours de l'année ; modifie les publications où il a l'écriture ; retire les siennes |
| `eleve` | les cours de toutes ses classes, année par année | lit |
| `superStaff` | tous les cours de toutes les années | lit |
| `admin` | tout, comme `superStaff` | et administre : retirer toute publication, rendre un fonds à un nouveau titulaire, tenir la liste des catégories |

**La barre latérale se monte selon le rôle :**

- **professeur** : ses cours de l'année ; une section repliée pour les
  années passées ;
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

**Le montage proposé**, à mesurer au lot 1 avant d'écrire une ligne :

- **un groupe par promotion** — une classe d'une année (`mpsi1-2026@…`),
  créé à la rentrée **depuis les données** : autant de promotions que le SIS
  compte de classes cette année-là. La poussée **ajoute** la promotion à
  l'élève sans retirer les précédentes. Chaque dossier de publication est
  partagé en lecture aux promotions visées ;
- **la direction** : un groupe `direction` réunissant `superStaff` et `admin`,
  en lecture sur toutes les publications ;
- **les droits d'une publication** portés par le partage de son dossier :
  lecture aux promotions et aux personnes ajoutées, écriture aux collègues
  désignés.

**Reste le propriétaire des pièces, et deux exigences tirent en sens
contraire :**

| | pièces dans un **fonds par matière** (compte de groupe des professeurs de la matière) | pièces dans le **Files de l'auteur** |
| --- | --- | --- |
| départ d'un professeur | rien à faire : on le retire du groupe | les pièces partent avec son compte ; `admin` doit les confier à un successeur avant la fermeture |
| droits d'écriture | **tout membre écrit partout** (mesuré) : le LMS restreint à l'auteur et aux désignés, mais Files ouvre le fonds entier à chaque professeur de la matière | tenus par Stalwart lui-même, partout, Files compris |

Le lot 1 mesure ce qui peut rapprocher les deux : un partage posé sur un nœud
du fonds restreint-il un membre du groupe ; `admin` peut-il transférer les
dossiers d'un compte à un autre. Le choix se fait sur ces mesures (§ 12).

La base du LMS garde la publication et **la référence** de chaque pièce ; le
nom, la taille et le type se lisent dans Files au moment d'afficher.

## 9. La programmation, et le minuteur

Une publication programmée doit devenir visible **à l'heure dite, sans que
personne n'agisse** — c'est un minuteur. Or ses pièces se lisent par le
partage de Stalwart : tant que le dossier n'est pas partagé, l'élève ne lit
rien, et le partager est un acte qui demande les droits de quelqu'un.
`FOUNDATIONS.md` écarte le minuteur et le compte de service (décisions 6
et 8). Trois voies :

| voie | ce qu'elle coûte |
| --- | --- |
| **a.** à l'heure dite, la publication passe « à publier » chez son auteur, qui reçoit un courrier et publie d'un geste | tient les fondations ; le corrigé attend que le professeur agisse |
| **b.** un minuteur du socle publie à l'heure, avec une **clé que l'auteur délègue** en programmant, limitée à ses fichiers — si la version posée de Stalwart sait restreindre une clé ainsi | automatique ; **amende les décisions 6 et 8** de `FOUNDATIONS.md` |
| **c.** partager dès la création, cacher dans le LMS jusqu'à l'heure | écartée : le corrigé se lit dans Files avant le DS |

La voie **b** se lit d'abord dans la documentation de Stalwart v0.16.19,
puis se mesure au lot 1. Si la clé ne se restreint pas, reste **a**.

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
  sur les comptes qui portent les pièces : les fonds, ou les comptes des
  professeurs (§ 8).
- **25 Mo par fichier** suffisent aux énoncés et aux scans ; la limite reste
  celle de Stalwart.

## 12. Les lots

Un commit par étape ; chaque lot se montre en ligne par `scripts/bascule.sh`.

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | promotions, direction, partage d'un nœud de fonds, transfert entre comptes, clé déléguée, courrier à une adresse de groupe — sur comptes jetables ; §§ 8 et 9 confirmés ou repris |
| 2 — l'annuaire | promotions de l'année et `direction` créées ; la poussée ajoute la promotion |
| 3 — la base | tables, catégories, RBAC ; migration passée |
| 4 — la coque | l'entrée LMS, la barre latérale selon le rôle et l'année |
| 5 — publier | publier, compléter, programmer, accorder des droits |
| 6 — consulter | le fil, les filtres, la recherche, la page, l'aperçu, le repère « nouveau » |
| 7 — communiquer | l'annonce et l'avis de publication, par courrier |
| 8 — retirer, administrer | l'auteur retire ; `admin` retire, confie, tient les catégories |
| 9 — recette | un compte de chaque rôle, sur téléphone et sur poste |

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

**Reste à trancher, après la mesure du lot 1 :**

1. **Le propriétaire des pièces** (§ 8) : fonds par matière, ou Files de
   l'auteur avec transfert au départ.
2. **La programmation** (§ 9) : amender `FOUNDATIONS.md` pour une clé
   déléguée, ou publier d'un geste à l'heure dite.
