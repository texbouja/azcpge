# 0.42 — Les partages de Files

**À discuter — rien n'est implémenté.**

Sadik, 3 nov. 2026 : « Je n'arrive plus à cerner la logique derrière les
partages et je crains de faire des choix qui auront de mauvaises
conséquences ailleurs. Toute la couche est à revoir. Mieux se conformer aux
méthodes Stalwart/Bulwark et simplifier l'UX pour l'utilisateur selon une
logique qu'il a l'habitude de suivre sur les stockages Cloud. En plus aucun
système de cache n'est mis en place, la navigation dans les dossiers
partagés est la plus lente de la plateforme. »

Puis, le même jour :

1. partir des règles de Stalwart et de Bulwark : « va de soi » ;
2. « *Files* s'occupe de ce pour quoi il a été conçu : il ne montre que les
   partages explicites qui ont été effectués dans *Files*. LMS et Mur ne
   créent plus de partage *Files* » ; un dossier comme `Contenu` héberge ce
   que l'utilisateur publie, rangé par source, un dossier par publication ;
3. l'UX d'un stockage en ligne : « tout à fait » ;
4. la vitesse : « absolument nécessaire, le point le plus critique ».

## 1. Ce qui se passe

**Un partage Stalwart sert trois usages qui n'ont rien à voir.**

| usage | exemples | ce que l'utilisateur en voit |
| --- | --- | --- |
| ce qu'on partage dans *Files* | un `.docx` partagé à une collègue, le TIPE d'un élève | ce qu'il attend |
| ce que le LMS lit au nom de quelqu'un | les pièces d'une publication, celles d'une planche, le cahier de textes | des dossiers qu'il n'a pas demandés, souvent vides ou partiels |
| le fonctionnement interne | les portes `entrees/<groupe>`, le partage de `Colles` à la direction | des dossiers techniques |

Le relevé du 3 nov. (0.20.8) : la direction recevait **67 racines** du Drive
du centre, onze *Colles* sans dire de qui ; et les semaines de colle de
*Files* ne sont pas la colle — une planche est un texte en base, le Drive ne
garde que les pièces déposées à côté.

**Les règles de Stalwart v0.16.24, lues dans son source** — elles ont été
découvertes au fil des chantiers, jamais posées d'avance :

- d'un compte partagé, on voit **les nœuds dont le partage nous nomme, et
  leurs enfants directs** — rien au-delà, pour `FileNode/get` comme pour
  `FileNode/query` (`crates/common/src/sharing/resources.rs`,
  `shared_documents`) ;
- un nœud créé sans partage **recopie celui de son parent** à la création,
  et ses droits sont les siens plus ceux de son parent immédiat (journal
  0.20.1, 27 sept.) ;
- les dossiers au-dessus d'un nœud partagé ne se montrent pas : un `TODO`
  du source le dit (`draft-14 section 5 case 2`) ; Stalwart 1.0 y pose des
  dossiers fantômes ;
- un membre du compte (le compte des tâches dans `lms`) y voit tout.

**Le LMS dépend des partages.** Un élève, un collègue, la direction lisent
les pièces **avec leurs propres droits Stalwart**, dans le navigateur
(`fetchBlob`, `downloadBlob`) ou côté serveur (`lireNoeuds(acteur.creds…)`).
Chaque règle d'accès du LMS s'écrit donc deux fois : en base, et en partages
— et la seconde fuit dans *Files*.

**Le Mur fait déjà autrement** (0.66) : ses fichiers vivent dans `lms`, au
nom du compte des tâches, et le socle les sert après ses propres règles
(`app/api/lms/{mur,blog}/[id]/fichiers`). Aucun partage par dossier, aucune
règle dédoublée. C'est le modèle à étendre.

**La lenteur.** *Files* relit en entier, à chaque navigation, chaque compte
qu'on lui partage (`listAllFileNodesAcrossAccounts`, appelée à l'ouverture
d'un dossier, à la résolution d'une adresse, pour la rubrique *Partagés avec
moi*) : pour le Drive du centre, 752 nœuds, au-delà de la borne de 500, donc
une lecture, une pagination par `FileNode/query`, puis des lectures par lots,
et les comptes l'un après l'autre. Rien n'est gardé d'une navigation à
l'autre. Les comptes partagés sont aujourd'hui presque tous le Drive du
centre — c'est-à-dire l'effet des partages du LMS.

## 2. Le modèle

### 2.1 *Files*

*Files* montre **ce qu'on a partagé dans *Files*, et rien d'autre** :

- *Mes fichiers* : son compte ;
- *Partagés avec moi* : ce que d'autres ont partagé, **rangé par
  propriétaire** (« Fichiers de Mme X »), comme un stockage en ligne — un
  dossier partagé s'ouvre et contient ce qu'il annonce ;
- aucun dossier technique, aucune trace du LMS ni du Mur.

La rubrique, la page par propriétaire, la liste des fichiers partagés seuls :
c'est le travail de Bulwark amont (1.20, `d9ffe8a76` « Files from
<name> »), à reprendre plutôt qu'à réécrire. L'arbre des dossiers parents
posé hier (`/api/fichiers/chemins`) n'a plus d'objet et se retire.

### 2.2 Le LMS et le Mur

**Ils ne créent plus aucun partage *Files*.** Leurs fichiers vivent dans
`lms`, au nom du compte des tâches ; le socle les sert, après ses règles de
lecture — publiée, à qui, fermée à la direction (0.20.7), retirée — comme le
Mur depuis 0.66. Une seule règle d'accès, en base.

Ce que cela touche : chaque écran qui lit une pièce avec les droits de qui
regarde passe par une route du socle — publication, planche et rapport de
colle, cahier de textes, témoignages, sujets de concours, suivi TIPE, la
liseuse et l'œil à côté.

### 2.3 Mes publications

Un dossier de *Mes fichiers*, comme `Contenu`, porte **ce que
l'utilisateur a publié**, rangé par source (Sadik, 3 nov.) :

```
Mes publications
├── LMS
│   ├── Publications
│   │   └── <titre> ─ ses pièces jointes, ses documents créés dans la plateforme
│   └── Activités
│       └── <activité> ─ …
└── Mur
    ├── Articles du blog
    │   └── <titre> ─ …
    └── Sujets de concours
        └── <titre> ─ …
```

Un dossier par publication, qui contient **toutes ses pièces jointes et les
documents créés dans la plateforme**. Le nom se décide à la bascule (§ 5,
question 1).

## 3. Les partages d'aujourd'hui, et leur sort

| partage | posé par | lu par | sort proposé |
| --- | --- | --- | --- |
| dossier d'une publication → promotions, cohortes, personnes, direction | `appliquerLePartage` (`lib/lms/publications.ts`) | élèves, direction, à l'écran du LMS | **retiré** ; servi par le socle |
| dossier d'une publication → collègues en écriture | idem | les co-auteurs, à l'écran du LMS | retiré ; le droit d'écrire reste en base (question 2) |
| `professeurs/<prof>` → le professeur, tous droits | `poserLArborescence` | le professeur, dans *Files* | dépend de la question 1 |
| `communs/<matière>-<niveau>`, `communs/profs` → groupes | idem | les professeurs d'une matière | question 3 |
| `entrees/<groupe>` → promotions, direction | `poserLesPortes` | personne : elles ouvrent le compte `lms` aux groupes (0.21) | **retiré** avec les partages qu'elles servaient |
| `Colles` → direction | `partagerLesCollesALaDirection` | les rapports de colle de la direction | **retiré** ; servi par le socle |
| pièces du cahier de textes → direction | `lib/lms/cahier-pieces.ts` | la direction, au cahier | **retiré** ; servi par le socle |
| `Programmes`, `Témoignages`, `Sujets de concours` → promotions, professeurs, direction | `tenirLaRacine` | élèves et professeurs, au Mur — et dans *Files* | question 4 |
| `eleves/<élève>/TIPE/<année>` → l'élève en écriture, l'encadrant, la direction | `lib/sis/tipe-dossiers.ts` | l'élève y dépose **dans *Files*** | question 5 |
| une archive, en lecture pour tous | `rabattreLesArchives` (`lib/lms/archives.ts`) | auteur et destinataires d'une activité passée | **retiré** : la règle se tient en base ; 0.20.9 corrige d'abord la réouverture |

Le lot 1 complète ce tableau par un relevé du Drive : chaque nœud partagé,
son partage, la règle qui l'a posé ; un nœud qu'aucune règle n'explique est
une question.

## 4. La vitesse

**D'abord mesurer** : temps d'ouverture d'un dossier partagé, d'une
adresse, de la rubrique, nombre de requêtes — au poste et au téléphone, pour
un élève, un professeur, la direction. Les mêmes mesures après chaque lot.

**Puis garder** : la liste des nœuds de chaque compte se lit **une fois**,
se garde pour la session, et ne se met à jour que par ce qui a changé —
Stalwart v0.16.24 sert `FileNode/changes` (`crates/jmap/src/changes/get.rs`)
et signale les changements d'état par le canal de poussée que le socle
tient déjà. Une navigation ne fait plus aucun appel quand rien n'a changé.
Voir d'abord ce que Bulwark amont a fait depuis notre fourche (117
changements de *Files* de retard) avant d'écrire quoi que ce soit.

**Enfin, moins à lire** : sans les partages du LMS, la plupart des comptes
n'auront plus de compte partagé du tout ; ceux qui en ont un n'y liront que
ce qu'on leur a partagé dans *Files*.

## 5. Les questions

1. **Où vivent les fichiers publiés ?**
   - **dans le Drive du centre** (`lms`), comme aujourd'hui et comme le Mur :
     une publication survit au départ de son auteur (`confier`), un fichier
     supprimé par mégarde dans *Files* ne la casse pas ; *Mes publications*
     est alors le dossier de l'auteur dans `lms` (`professeurs/<prof>`),
     montré **dans *Mes fichiers*** et non sous *Partagés avec moi* ;
   - **dans son propre compte** : c'est vraiment son dossier, compté à son
     quota ; mais le socle doit lire les comptes de chacun, et une
     suppression dans *Files* retire la pièce de la publication.

   Recommandé : le Drive du centre.
2. **Les collègues en écriture** (droits nommés, encadrants d'une
   activité) : écrire une publication se fait au LMS ; ont-ils aussi besoin
   de voir ses fichiers dans *Files* ? Sinon le droit reste en base, et rien
   ne se partage.
3. **Les espaces communs** (`communs/<matière>-<niveau>`) : sont-ils une
   bibliothèque de l'équipe, à garder comme un partage *Files* explicite, ou
   un lieu de publication du LMS, servi par le socle ?
4. **Programmes, témoignages, sujets de concours** : le Mur les montre ; les
   garder aussi dans *Files*, comme une bibliothèque du centre partagée
   explicitement, ou seulement au Mur ?
5. **Le dossier TIPE** : l'élève y dépose depuis *Files* — c'est un vrai
   partage *Files*, entre l'élève, son encadrant et la direction. Le garder
   tel quel, mais le ranger dans le compte de l'élève, partagé par lui ?

6. **Les partages d'écriture** (audit, § 1.3) : l'auteur, le colleur, le
   co-auteur, l'élève écrivent avec leurs propres droits. Les garder comme
   partages *Files* explicites, ou faire écrire le socle après ses règles,
   comme le Mur ?
7. **Stalwart 1.0** (audit, § 3.2) : la refonte se bâtit-elle sur 0.16, ou
   attend-elle la migration ?

L'audit du 3 nov. (`audit.md`) précise les questions 3 et 4 : un espace
d'équipe peut être le Drive d'un groupe Stalwart ; témoignages et sujets de
concours n'ont pas d'autre source que *Files*.

## 6. Les lots

1. **Le relevé et la mesure** : le tableau du § 3 complet, nœud par nœud ;
   les temps du § 4, avant toute chose.
2. **La vitesse de *Files*** : la liste gardée, les changements par
   `FileNode/changes` et la poussée. Indépendant du reste, et le plus
   pressé.
3. **Le socle sert les pièces** : une route par lieu de lecture, après la
   règle du module ; les écrans y passent. Le code tolère les deux formes :
   un partage encore posé ne gêne rien.
4. **Mes publications** : le dossier, rangé par source, un dossier par
   publication.
5. **La bascule des partages** : étape nommée, sauvegarde d'abord ; les
   partages du LMS se retirent, nœud par nœud, depuis le relevé du lot 1 ;
   recompte à zéro. Jamais dans le même passage qu'un déploiement.
6. ***Partagés avec moi* à la manière de Bulwark** : par propriétaire ;
   l'arbre des dossiers parents (0.20.8) se retire.
7. **L'épreuve** : élève, professeur, colleur, direction ; au poste et au
   téléphone ; la mesure du § 4 comparée à celle du lot 1.
