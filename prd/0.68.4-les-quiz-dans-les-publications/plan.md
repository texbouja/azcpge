# 0.68.4 — Les quiz dans les publications

Suite de 0.68.1 (l'éditeur), 0.68.2 (les quiz notés) et 0.68.3 (l'import).
Intention : `draft.md` (Sadik, 19 nov. 2026). Discuté le 19 nov. : voir
*Arbitrages*.

## Ce qu'on veut

Un quiz se publie comme un cours ou une feuille d'exercices : dans le fil
du cours ou de l'activité, à sa date, à côté de ce qui l'entoure. La section
*Quiz* du LMS disparaît.

## État des lieux (audit du 19 nov.)

**Les publications.**
- Une publication a une catégorie. *Mes cours* en a six : Cours,
  Exercices, DS, DL, Sujets de synthèse, Sujets de concours.
- Dans une activité, la catégorie n'est pas choisie : c'est celle de la
  nature de l'activité (Renforcement, Concentration…, règle de 0.20.3).
  L'écran d'une activité n'a donc pas de filtre par catégorie.
- La fenêtre *Publier* est déjà la même dans un cours et dans une
  activité. Dans une activité, elle cache la catégorie et montre
  *Matière*.
- Une publication porte des pièces (PDF, images…) et des documents
  Markdown « sur site ». Le document reste dans le Contenu de l'auteur,
  s'y modifie, et la publication le suit.
- Il y a 81 publications : 76 dans des cours, 5 dans des activités. Ces 5
  sont dans une catégorie de nature : 3 Devoirs surveillés,
  1 Concentration, 1 Renforcement.

**Les quiz.**
- Les quiz vivent à part, dans la section *Quiz*, une entrée par cours ou
  activité. Deux interrupteurs y donnent accès :
  - *Paramètres › LMS › Quiz*, pour un cours (un seul ouvert : MP2 · Maths) ;
  - la case *Support des quiz*, pour une activité (une seule cochée).
- Il y a un quiz en ligne, *Espaces vectoriels normés (I)*, avec
  11 copies rendues. Sa migration doit les garder intactes.
- L'import lit le format `azcpge.formulaire`. Aucun export n'existe : un
  quiz entre dans la plateforme et n'en ressort pas sous forme de fichier.
  Les types de questions de l'éditeur et ceux du format se
  correspondent un à un, donc l'aller-retour est possible sans perte.

## Ce qui change

### 1. Quiz devient une catégorie de *Mes cours*

Une septième catégorie, *Quiz* (abrégé `Qz`), à la suite des six autres.
Elle se filtre comme les autres dans le fil.

### 2. La fenêtre *Publier*, catégorie *Quiz*

| Champ | Ce qu'il fait |
|---|---|
| Catégorie | *Quiz* fait apparaître les champs ci-dessous |
| Titre | titre de la publication **et** du quiz |
| Description | description du quiz (Markdown), montrée aussi dans le fil |
| *Charger un fichier* | un `.json` (ou un `.zip`) préparé, au format `azcpge.formulaire` ; il remplit titre, description et questions |
| *Éditer* | visible seulement pour la catégorie *Quiz* ; ouvre l'éditeur des quiz en plein écran ; on revient à la fenêtre en le fermant |
| Classes, programmation, *Prévenir les élèves*, *La direction peut accéder*, droits | comme pour toute publication |

Les pièces restent permises à côté du quiz : un énoncé, une figure.

Le quiz garde ses propres réglages dans l'éditeur : ouverture et fermeture
des réponses, moment de la correction, points. La programmation de la
publication dit **quand les élèves le voient** ; l'ouverture du quiz dit
**quand ils peuvent répondre**. Sans ouverture, il s'ouvre quand il devient
visible.

*Prévenir les élèves* répond à la question restée ouverte en 0.68.2 : les
élèves n'avaient aucun signal qu'un quiz était paru.

### 3. Dans une activité, la même fenêtre

La catégorie se choisit parmi celles de *Mes cours*, *Quiz* compris, quelle
que soit la nature de l'activité. Le champ *Matière* reste. Le fil de
l'activité gagne le filtre par catégorie. La règle de 0.20.3 (« la
catégorie d'une publication d'activité est sa nature ») est levée.

### 4. Ce que l'élève voit

Le quiz est une publication du fil, avec le disque *Qz*. On l'ouvre comme
une publication : l'accueil du quiz (description, prérequis, points), puis
*Commencer*, puis les questions une par écran. La carte du fil donne son
état : *à faire*, *rendu*, ou sa note.

### 5. Ce qui disparaît

- La section *Quiz* du LMS et ses écrans. Les anciennes adresses mènent
  au fil du cours, filtré sur *Quiz*.
- *Paramètres › LMS › Quiz* et la case *Support des quiz*. Ils n'ouvraient
  que l'entrée de la section ; tout cours et toute activité reçoivent
  désormais des quiz.
- Leurs données (la table des cours ouverts, la colonne de la case) sont
  supprimées dans un second passage, après la bascule, selon la règle des
  migrations.

### 6. Le quiz, un format de la plateforme

- **Exporter** : depuis l'éditeur, *Exporter (.json)* rend le quiz au
  format `azcpge.formulaire`, celui que l'import lit. Un test garantit
  l'aller-retour (exporter puis réimporter redonne le même quiz).
- **Le guide** pour les modèles reste accessible depuis la fenêtre, sous
  *Charger un fichier*.
- **Les sondages du Mur** s'exportent de la même façon.
- **Dans Files** (arbitrage A) : le quiz est un
  fichier de l'auteur, rangé dans `Contenu/`. Il s'ouvre dans l'éditeur
  des quiz comme un `.md` s'ouvre dans les Éditeurs, se partage à un
  collègue, se reprend d'une année sur l'autre. La publication le suit,
  comme elle suit un document Markdown.

### 7. Les droits

Ceux des publications, sans règle à part :
- l'auteur édite et retire ;
- la direction lit, essaie et voit les résultats quand *La direction
  peut accéder* est coché.

C'est la règle posée le 18 nov. pour les quiz, désormais portée par la
publication.

### 8. La migration du quiz existant

*Espaces vectoriels normés (I)* devient une publication *Quiz* de
MP2 · Maths :
- publiée à sa date d'origine (18 nov.), sans courrier ;
- les 11 copies, les notes et la fiche des élèves restent intactes.

## Arbitrages (Sadik, 19 nov.)

**A. Le quiz est un fichier du Contenu de l'auteur** (`Titre.quiz.json`),
comme un `.md`. La base garde la version publiée et les copies.

**B. Un fichier à plusieurs quiz, chargé dans la fenêtre : on en choisit
un.** Une publication porte un quiz.

**C. La nature d'une activité et la catégorie d'une publication sont deux
choses différentes.** Toute activité, quelle que soit sa nature, publie
dans les catégories de *Mes cours* : une activité peut proposer des cours,
des exercices, des sujets de synthèse, des quiz. *Quiz* est une catégorie
de *Mes cours*, donc aussi des activités. Les 5 publications rangées dans
une catégorie de nature rejoignent une catégorie de *Mes cours* :

| Publication | Activité | Nature → catégorie |
|---|---|---|
| DS 2, DS 3, DS 4 — Maths | DS MP | Devoirs surveillés → **DS** |
| Espaces vectoriels normés. | Exercices avec solutions | Renforcement → **Exercices** |
| Sujet de concentration | Novembre - MP Groupe GA3 | Concentration → **Sujets de synthèse** (à confirmer) |

**D. Les catégories de nature restent dans *Paramètres*** pour l'instant ;
leur usage sera repensé plus tard. Plus aucune publication neuve ne les
prend.

## Lots

*Revus le 19 nov., après l'arbitrage A : le fichier étant la référence, il
doit exister dès le premier quiz publié. L'ancien lot 6 (Files) rejoint le
lot 2 ; sans cela, chaque quiz aurait été migré deux fois.*

1. **L'export** : un quiz ou un sondage vers `azcpge.formulaire`, et le
   test d'aller-retour. *Exporter (.json)* dans l'éditeur. **Livré le
   19 nov.**
2. **Le quiz, fichier du Contenu, et sa publication** — sans écran :
   - la catégorie *Quiz* ;
   - un fichier `Titre.quiz.json` se crée, se lit et s'enregistre dans
     `Contenu/`, comme un `.md` ;
   - une publication *Quiz* lie un tel fichier. À la publication, la
     plateforme le lit, le vérifie et en tire le quiz que les élèves
     remplissent ;
   - publier, programmer, changer les classes, mettre à la corbeille et
     rétablir agissent sur le quiz ;
   - enregistrer le fichier met à jour le quiz publié. Les copies déjà
     rendues gardent leur version.
3. **La fenêtre *Publier*** :
   - la catégorie *Quiz*, *Charger un fichier*, *Éditer* (l'éditeur
     ouvert sur le fichier) ;
   - l'activité adopte les catégories de *Mes cours*.
4. **La lecture** : le quiz dans la page de la publication, l'état sur la
   carte du fil, la direction.
5. **La bascule** :
   - la migration du quiz existant (son fichier naît dans le Contenu de
     son auteur) et des 5 publications de nature (arbitrage C) ;
   - le retrait de la section, des réglages et de la case ;
   - la redirection des anciennes adresses.
6. **Files** : un `.quiz.json` ouvert depuis Files s'ouvre dans l'éditeur
   des quiz ; *Depuis Fichiers* l'accepte dans la fenêtre.
7. **Le second passage** :
   - la suppression des données devenues inutiles ;
   - la mise à jour du tutoriel « Préparer un formulaire avec un
     assistant d'IA et l'importer » et du guide.

Chaque lot est vérifié au téléphone avant d'être dit livré.

## État (19 nov. 2026)

Les sept lots sont livrés.

| Lot | Ce qui a eu lieu |
|---|---|
| 1 | *Exporter (.json)* dans l'éditeur ; l'import garde les choix tels qu'écrits (une espace finale portée par des copies) |
| 2 | La catégorie *Quiz*, le fichier `.quiz.json` dans `Contenu/Quiz/`, la publication qui le porte (migration 0191). La construction de l'image a dû passer à 4 Go de tas |
| 3 | La fenêtre *Publier* : *Charger un fichier*, *Éditer*, le guide ; l'activité publie dans les catégories de *Mes cours*, garde *Matière*, se filtre |
| 4 | Le quiz dans la page de sa publication (l'élève le remplit ; l'auteur et la direction : *Résultats*, *Essayer*) ; son état sur la carte ; *La direction peut accéder* vaut pour le quiz ; la reprise d'un quiz d'archive part de son fichier |
| 5 | La section *Quiz*, le réglage et la case retirés ; les anciennes adresses mènent au fil filtré ; les 5 publications de nature rangées en DS, Exercices, Sujets de synthèse (migration 0192) |
| 6 | Un `.quiz.json` s'ouvre depuis Files dans l'*Éditeur de quiz* ; *Depuis Fichiers* dans la fenêtre |
| 7 | La table et la colonne de l'ouverture aux quiz supprimées (migration 0193, après le déploiement du code qui les ignorait) ; le tutoriel et le guide mis à jour |

**Ce qui diffère du plan.**
- Le quiz des normes rejoint son fil **à la prochaine ouverture du LMS par son
  auteur**, dans sa session : son fichier naît dans son Contenu, et le socle
  n'agit jamais au nom d'un membre. Entre la bascule du lot 5 et cette
  ouverture, les élèves ne l'atteignent pas.
- Les dossiers Files des 5 publications rangées en catégorie de nature
  gardent le nom de l'ancienne catégorie : les déplacer demandait d'agir au
  nom de leurs auteurs. Le LMS n'en dépend pas.
- *Concentration → Sujets de synthèse* n'a pas reçu de confirmation : à
  corriger par *Corriger* si Sadik en décide autrement.
