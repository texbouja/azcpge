# 0.20 — Le socle LMS

Le premier chantier du module LMS, et celui qui ouvre sa dizaine
(`prd/README.md`). Il pose ce qui sert tous les jours : **un professeur publie
des documents pour ses classes, ses élèves les consultent.** Le modèle est
Google Classroom, ramené à ce que le centre en fera : une publication porte
une catégorie, un titre, une description et une ou plusieurs pièces, et
chaque pièce s'ouvre depuis la page de la publication.

## 1. Ce que 0.20 livre, et ce qui va ailleurs

**Livré ici :**

- l'entrée **LMS** dans le rail, pour les rôles qui y ont accès ;
- la barre latérale du module, montée selon le rôle (§ 5) ;
- **publier** : catégorie, titre, description, pièces ;
- **consulter** : le fil d'un cours, filtrable par catégorie, et la page d'une
  publication avec ses pièces ;
- **modifier** et **retirer** une publication, par son auteur.

**Chantiers à part**, dans la dizaine `0.2x` et numérotés à leur ouverture :

| sujet | pourquoi à part |
| --- | --- |
| les quiz | un objet à lui, avec ses réponses et sa correction |
| les commentaires | une dépendance à choisir : le chantier explore, puis pose |
| la boîte de dépôt des devoirs | mesurée le 23 sept. : le dépôt se fait à l'aveugle (`docs/etude-fichiers`, § 5) et demande son propre écran |
| le contenu embarqué (texte mis en forme, vidéo) | exclu du premier temps par le draft |

Les colles ont déjà un chantier ouvert, `0.06` : voir § 10.

## 2. Le cours : une classe et une matière

Dans Classroom, le professeur crée une « classe » et y invite ses élèves. Ici
le centre sait déjà qui enseigne quoi et à qui : **le cours est
l'affectation** du SIS, une classe et une matière. MPSI 1 — Mathématiques est
un cours ; le professeur qui y est affecté y publie ; les élèves inscrits en
MPSI 1 y lisent.

Conséquences :

- **aucun écran pour créer un cours**. Il apparaît avec l'affectation, et
  disparaît de la barre du professeur quand l'affectation passe à un autre
  (les publications restent au cours, voir § 10) ;
- **aucune invitation d'élève** : l'inscription en classe suffit ;
- un professeur qui enseigne la même matière dans deux classes peut **publier
  une fois pour les deux**. La publication vise un ou plusieurs de ses cours
  d'une même matière.

## 3. La publication

| champ | ce qu'il porte |
| --- | --- |
| catégorie | une des quatre (§ 4) |
| titre | court, obligatoire |
| description | texte brut, facultatif — ce que l'auteur a écrit, sans mise en forme |
| pièces | un fichier ou plusieurs |
| cours visés | un ou plusieurs cours de l'auteur, même matière |
| auteur, date | posés par le serveur |

Une publication est **visible dès qu'elle est publiée** : pas de brouillon ni
de publication programmée en 0.20 (§ 10).

## 4. Les catégories

**Cours, Exercices, Sujets de synthèse, Sujets de concours**, dans cet ordre.
Elles sont écrites en base par la migration et ne s'éditent pas depuis
l'écran en 0.20. Le fil d'un cours se filtre par catégorie ; sans filtre, il
montre tout, de la plus récente à la plus ancienne.

## 5. Qui voit quoi

| rôle | entrée LMS | ce qu'il voit | ce qu'il fait |
| --- | --- | --- | --- |
| `staff` | non | — | — |
| `superStaff` | oui | tous les cours de toutes les classes | lit |
| `tutor` | oui | ses cours | publie, modifie, retire les siennes |
| `eleve` | oui | les cours de sa classe | lit |
| `admin` | à trancher (§ 10) | | |

**La barre latérale se monte différemment pour chacun :**

- **professeur** : ses cours, un par ligne — « MPSI 1 · Mathématiques » ;
- **élève** : les matières de sa classe ;
- **superStaff** : une section pliable par classe, les matières dedans.

Les droits suivent le modèle du SIS : l'écran s'ouvre par le RBAC d'écran, le
périmètre se calcule côté serveur à partir des affectations et des
inscriptions, et **ce qui est hors de portée répond introuvable**.

## 6. L'écran

**La charte est celle du site.** Le module reprend la coque du SIS : rail des
applications, barre latérale au code visuel de Mail, barre du haut du
courrier. Rien n'y explique ce qu'il fait (`AGENTS.md`) : des intitulés, des
boutons, une infobulle au besoin.

- **Le fil** : les publications du cours, chacune sur une ligne — catégorie,
  titre, date, nombre de pièces. Les catégories en tête, en filtres.
- **La publication** : titre, catégorie, description, puis les pièces. Un PDF
  ou une image s'ouvre dans l'aperçu que Files utilise déjà ; le reste se
  télécharge.
- **Publier** : un formulaire — cours visés, catégorie, titre, description,
  pièces ajoutées par glisser-déposer ou par sélection.

Chaque écran est vérifié sur téléphone avant d'être dit livré : l'élève
consulte depuis le sien.

## 7. Où vivent les pièces — mesuré le 23 sept.

Trois voies possibles, mesurées sur des comptes jetables détruits ensuite :

| voie | constat | sort |
| --- | --- | --- |
| **dans le Files du professeur**, un dossier par publication partagé en lecture au groupe de chaque classe visée | l'élève voit et télécharge la pièce (200) ; il ne peut ni la supprimer ni la modifier. Même résultat pour un partage à un compte nommé | **retenue** |
| dans le **compte de groupe** de la classe | tout membre y écrit, et **supprime les fichiers des autres** ; le professeur, non membre, n'y accède pas | écartée |
| dans un compte de service | contraire à la décision 6 de `FOUNDATIONS.md` | écartée |

La voie retenue tient les principes du socle : **le professeur publie en son
nom**, dans son propre espace, et le partage passe par les groupes que la
poussée du SIS tient déjà à jour. Elle a deux effets à connaître :

- l'élève retrouve aussi ces dossiers **dans son Files**, sous le compte du
  professeur, en lecture ;
- la direction ne lit les pièces que si le dossier lui est aussi partagé.
  Aucun groupe ne réunit les comptes `superStaff` aujourd'hui (§ 10).

La base du LMS garde la publication et **la référence** de chaque pièce ; le
nom, la taille et le type se lisent dans Files au moment d'afficher, pour ne
jamais diverger d'un renommage.

## 8. La base

Les tables du LMS vivent dans la base du SIS, comme le prévoit
`FOUNDATIONS.md` : catégories, publications, cours visés par une publication,
pièces. Le RBAC d'écran du LMS s'écrit dans la même table que celui du SIS,
sous des écrans qui lui sont propres.

La migration est **additive** : aucune table existante ne change. Elle se
passe à part du déploiement, par `scripts/migrer-sis.mjs` : le code qui
tolère l'absence des tables part d'abord, le module reste éteint, puis on
migre.

## 9. Les lots

Un commit par étape ; chaque lot se montre en ligne par `scripts/bascule.sh`.

| lot | ce qui se montre |
| --- | --- |
| 1 — la base | tables, catégories, lignes du RBAC ; migration passée |
| 2 — la coque | l'entrée LMS dans le rail, la barre latérale selon le rôle, des cours vides |
| 3 — publier | un professeur publie ; les pièces partent dans son Files et se partagent |
| 4 — consulter | le fil, le filtre par catégorie, la page d'une publication, l'aperçu |
| 5 — modifier, retirer | l'auteur corrige ou retire ; le partage suit |
| 6 — recette | un compte de chaque rôle, sur téléphone et sur poste |

## 10. À trancher

1. **`admin`** (`sisadmin@mpstar.ma`) voit-il le LMS, et comment ?
2. **La direction et les pièces.** Pour que `superStaff` lise les pièces, il
   faut lui partager chaque dossier : nommément à chacun, ou par un groupe
   `direction` à créer dans l'annuaire. Le groupe évite de repartager tout le
   fonds quand la direction change.
3. **Le départ d'un professeur.** Les pièces vivent dans son compte : s'il
   est fermé, elles disparaissent des publications. Transfert des dossiers au
   successeur, conservation du compte, ou copie à la clôture de l'année ?
4. **Brouillon et publication programmée** : utiles dès 0.20, ou plus tard ?
5. **Les colles.** `0.06` est ouvert dans la suite ordinaire. Le draft 0.20
   les renvoie à « un chantier à part » : `0.06` reste ce chantier, ou les
   colles passent dans la dizaine du LMS ?
6. **Prévenir l'élève** d'une nouvelle publication (courrier, notification) :
   dans 0.20, ou avec le chantier des notifications ?
