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
| **révéler une pièce plus tard** : l'énoncé avant le DS, le corrigé après | l'usage des DS le demande dès la première semaine | 0.20, à confirmer (§ 12) |
| **prévenir** d'une nouvelle publication | l'élève ne vient pas voir tous les jours | chantier des notifications |
| **l'annonce** : un message court au cours, sans pièce | « un mécanisme de base pour communiquer autour » | à confirmer (§ 12) |
| **commenter** une publication | idem | chantier à part, exploration d'une dépendance |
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
| pièces | un fichier ou plusieurs ; chacune peut porter une date de révélation (§ 12) |
| cours visés | un ou plusieurs cours de l'auteur, même matière, même année |
| auteur, date de publication, date de modification | posés par le serveur |

## 4. Les catégories

**Cours, Exercices, Sujets de synthèse, Sujets de concours**, dans cet ordre,
écrites en base par la migration. Le fil d'un cours se filtre par catégorie.

Les énoncés et corrigés de **DS** et de **devoirs libres** — l'exemple même
du draft — n'ont pas de catégorie dans cette liste (§ 12).

## 5. Qui voit quoi

| rôle | ce qu'il voit | ce qu'il fait |
| --- | --- | --- |
| `staff` | rien — pas d'entrée LMS | — |
| `tutor` | ses cours, de l'année et des années passées | publie dans ses cours de l'année ; modifie et retire les siennes |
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

- **un fonds par matière** — un compte de groupe (`fonds-maths@…`) dont les
  **professeurs** de la matière sont membres, et eux seuls. Les pièces y
  vivent : elles survivent au départ d'un professeur, qu'on retire du groupe.
  Un professeur peut y modifier le fichier d'un collègue de sa matière,
  comme dans une salle des professeurs ;
- **un groupe par promotion** — une classe d'une année (`mpsi1-2026@…`) —
  que la poussée **ajoute** à l'élève sans retirer les précédents. Chaque
  dossier de publication est partagé en lecture aux promotions visées : l'élève
  garde l'accès d'une année sur l'autre, et la promotion suivante ne voit pas
  ce qui ne lui était pas destiné ;
- **la direction** : un groupe `direction` réunissant `superStaff` et `admin`,
  en lecture sur chaque fonds.

À mesurer au lot 1 : un membre du fonds peut-il partager un dossier du fonds
à un groupe tiers ; l'élève y lit-il comme dans le dossier d'un professeur ;
que fait l'aperçu du socle d'un fichier situé dans un compte de groupe. Si la
mesure ferme cette voie, le plan revient ici avant tout code.

La base du LMS garde la publication et **la référence** de chaque pièce ; le
nom, la taille et le type se lisent dans Files au moment d'afficher.

## 9. La base

Les tables du LMS vivent dans la base du SIS, comme le prévoit
`FOUNDATIONS.md` : catégories, publications, cours visés, pièces, dernières
visites. Le RBAC d'écran du LMS s'écrit dans la même table que celui du SIS,
sous des écrans qui lui sont propres.

La migration est **additive**. Elle passe à part du déploiement, par
`scripts/migrer-sis.mjs` : le code qui tolère l'absence des tables part
d'abord, le module reste éteint, puis on migre.

## 10. Exploitation

- **La sauvegarde de Stalwart devient une condition de mise en service.**
  Aujourd'hui elle est manuelle : dernière archive le 15 sept., aucune tâche
  planifiée visible. L'archive du LMS en dépend entièrement.
- **Le quota.** Aucun n'est posé (`docs/etude-fichiers`, § 6). Un fonds par
  matière concentre le volume en neuf ou dix comptes : c'est là qu'un quota
  se pose et se surveille.
- **25 Mo par fichier** suffisent aux énoncés et aux scans ; la limite reste
  celle de Stalwart.

## 11. Les lots

Un commit par étape ; chaque lot se montre en ligne par `scripts/bascule.sh`.

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | fonds, promotions, direction éprouvés sur comptes jetables ; le § 8 confirmé ou repris |
| 2 — l'annuaire | fonds, promotions et `direction` créés ; la poussée ajoute la promotion |
| 3 — la base | tables, catégories, RBAC ; migration passée |
| 4 — la coque | l'entrée LMS, la barre latérale selon le rôle et l'année |
| 5 — publier | un professeur publie ; les pièces partent au fonds et se partagent |
| 6 — consulter | le fil, les filtres, la recherche, la page, l'aperçu, le repère « nouveau » |
| 7 — corriger, retirer | l'auteur remplace une pièce ou retire ; l'admin retire |
| 8 — recette | un compte de chaque rôle, sur téléphone et sur poste |

Le lot 2 touche l'annuaire de production et la poussée du SIS : il se passe
seul, après accord sur le § 8.

## 12. À trancher

1. **Les DS et devoirs libres** : une catégorie de plus (« Devoirs »), ou
   rangés sous une des quatre ?
2. **La révélation différée** d'une pièce — le corrigé après le DS : dès
   0.20 ?
3. **L'annonce**, message court sans pièce : dans 0.20, ou avec les
   commentaires ?
4. **Le fonds par matière** : acceptes-tu que les professeurs d'une même
   matière puissent modifier les fichiers les uns des autres ?
5. **Les promotions** : ajouter un groupe par classe et par année à
   l'annuaire, soit neuf groupes de plus à chaque rentrée.
6. **Les colles.** `0.06` est ouvert dans la suite ordinaire. Le draft 0.20
   les renvoie à « un chantier à part » : `0.06` reste ce chantier, ou les
   colles passent dans la dizaine du LMS ?
7. **L'administration de `admin`** : les trois gestes du § 5 (retirer, rendre
   un fonds, tenir les catégories) couvrent-ils ce que tu entends par « au-delà
   de superStaff » ?
