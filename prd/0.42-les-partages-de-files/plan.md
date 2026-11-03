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
   partages explicites qui ont été effectués dans *Files* » ; un dossier
   comme `Contenu` montre ce que l'utilisateur publie, rangé par source, un
   dossier par publication ;
3. l'UX d'un stockage en ligne : « tout à fait » ;
4. la vitesse : « absolument nécessaire, le point le plus critique ».

Et pour borner le tout : « mes demandes et les confirmations que j'ai
données à propos du partage dans *Files* concernent essentiellement
**l'affichage** (ce que les utilisateurs voient). **Stalwart peut continuer
à assurer le partage pour les écrans qui en ont besoin.** »

Ce que cela fixe : **aucun partage ne se retire, aucun écran du LMS ou du
Mur ne change sa façon de lire.** Le chantier porte sur ce que *Files*
montre, et sur sa vitesse.

## 1. Ce qui se passe

**Un partage Stalwart sert trois usages, et *Files* les montre tous.**

| usage | exemples | ce que *Files* en montre aujourd'hui |
| --- | --- | --- |
| ce qu'on partage dans *Files* | un `.docx` partagé à une collègue, le TIPE d'un élève | ce qu'on attend |
| ce que le LMS lit au nom de quelqu'un | les pièces d'une publication, le dépôt d'une colle, le cahier de textes | des dossiers qu'on n'a pas demandés, vides ou partiels |
| le fonctionnement interne | les portes `entrees/<groupe>` | des dossiers techniques |

Le relevé du 3 nov. (0.20.8) : la direction recevait **67 racines** du Drive
du centre, onze *Colles* sans dire de qui ; les semaines de colle de *Files*
ne sont pas la colle — une planche est un texte en base, le Drive ne garde
que les pièces déposées à côté.

**Les règles de Stalwart v0.16.24, lues dans son source** (audit, § 3.1) :

- d'un compte partagé, on voit **les nœuds dont le partage nous nomme, et
  leurs enfants directs** — rien au-delà (`sharing/resources.rs`,
  `shared_documents`) ;
- un nœud créé sans partage **recopie celui de son parent** ; ses droits
  sont les siens plus ceux de son parent immédiat (journal 0.20.1) ;
- les dossiers au-dessus d'un nœud partagé ne se montrent pas
  (`TODO draft-14 §5 case 2`) ;
- un membre du compte y voit tout ; versions, liens symboliques, rôles de
  dossier, abonnement à un partage : absents de 0.16.24.

**Ces partages restent** : le LMS lit avec les droits de qui regarde (audit,
§ 1), et le professeur, le colleur, le co-auteur, l'élève y écrivent avec
les leurs (audit, § 1.3). Seul ce que *Files* en fait change.

**La lenteur.** *Files* relit en entier, à chaque navigation, chaque compte
qu'on lui partage (`listAllFileNodesAcrossAccounts` : l'ouverture d'un
dossier, la résolution d'une adresse, la rubrique *Partagés avec moi*) —
pour le Drive du centre, 752 nœuds au-delà de la borne de 500 : une lecture,
une pagination, des lectures par lots, les comptes l'un après l'autre. Rien
n'est gardé d'une navigation à l'autre. Et ce qu'il lit là, il le lit pour
le montrer — c'est-à-dire, pour l'essentiel, pour montrer ce qu'il ne
devrait pas montrer.

## 2. Le modèle

### 2.1 Ce que *Files* montre

| | ce qu'on y voit |
| --- | --- |
| *Mes fichiers* | son compte |
| *Mes publications* | ce qu'on a publié dans la plateforme (§ 2.2) |
| *Partagés avec moi* | ce qu'une personne a partagé dans *Files*, **rangé par propriétaire** (« Fichiers de Mme X ») ; et, du Drive du centre, **ce qui est fait pour *Files*** (§ 2.3) |

Rien d'autre : ni dossier d'une publication qu'on lit au LMS, ni dépôt de
colle, ni porte, ni pièce du cahier. **Ils restent partagés** ; *Files* ne
les montre pas.

La rubrique, la page par propriétaire, la liste des fichiers partagés seuls
sont le travail de Bulwark amont (1.20, `d9ffe8a76` « Files from
<name> ») : à reprendre plutôt qu'à réécrire. L'arbre des dossiers parents
de 0.20.8 (`/api/fichiers/chemins`) se retire avec ce qu'il rangeait.

### 2.2 Mes publications

Une entrée de *Mes fichiers*, comme `Contenu`, montre **ce que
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

**Une vue, non un déplacement** : les fichiers restent où ils sont, dans le
Drive du centre, à leur partage — une publication survit au départ de son
auteur (`confier`), et ses lecteurs ne perdent rien. L'arborescence se
compose de la base (les publications de l'auteur, leur source) et désigne
leurs dossiers, que l'auteur détient déjà (`TOUT`). Ouvrir, prévisualiser,
télécharger s'y font comme ailleurs ; supprimer, non — une publication se
supprime au LMS (voir `docs/misuse/2026-10-23-…`).

### 2.3 Du Drive du centre, ce qui est fait pour *Files*

Une liste fermée, que le socle tient, et non une règle devinée d'un
partage :

| | pour qui | statut |
| --- | --- | --- |
| `eleves/<élève>/TIPE/<année>` | l'élève (il y dépose), son encadrant, la direction | montré |
| `Programmes`, `Témoignages`, `Sujets de concours` | promotions, professeurs, direction | question 2 |
| `communs/<matière>-<niveau>` | les professeurs d'une matière | question 1 |

Tout le reste du Drive du centre se tait dans *Files*. Le socle donne à
*Files* les racines qu'il montre ; *Files* ne lit du compte `lms` que leurs
sous-arbres (`FileNode/query` par `ancestorId`, que 0.16.24 tient) — et
plus ses 752 nœuds.

## 3. La vitesse

**D'abord mesurer** : temps d'ouverture d'un dossier, d'une adresse, de la
rubrique ; nombre de requêtes — au poste et au téléphone, pour un élève, un
professeur, la direction. Les mêmes mesures après chaque lot.

**Moins à lire** : le compte `lms` n'est plus lu entier (§ 2.3). Pour la
plupart des comptes, c'était l'essentiel de la lecture.

**Garder** : la liste des nœuds de chaque compte se lit **une fois**, se
garde pour la session, et ne se met à jour que par ce qui a changé —
`FileNode/changes` (servi par 0.16.24, `changes/get.rs`) et le canal de
poussée que le socle tient déjà. Une navigation où rien n'a changé ne fait
aucun appel. Voir d'abord ce que Bulwark amont a fait depuis notre fourche
(117 changements de *Files* de retard).

## 4. Ce qui ne bouge pas

- **Les partages Stalwart** : aucun ne se pose, ne se retire ni ne se
  réécrit dans ce chantier.
- **Les écrans du LMS et du Mur**, et leur façon de lire.
- **Les fichiers** : aucun ne se déplace, ne se recopie ni ne se supprime ;
  les dix orphelins de l'audit (§ 2) restent où ils sont, à Sadik de dire.

## 5. Les questions

1. **Les espaces communs** (`communs/<matière>-<niveau>`) : un espace
   d'équipe, à montrer dans *Files* sous *Partagés avec moi* ; ou un lieu de
   publication du LMS, tu comme les autres ? L'audit (§ 3.1) note qu'un
   espace d'équipe peut être, plus tard, le Drive d'un groupe Stalwart.
2. **Programmes, témoignages, sujets de concours** : les montrer dans
   *Files* (sisadmin@ y rédige les témoignages et les sujets, qui n'ont pas
   d'autre source), ou au Mur seulement — sisadmin@ les gardant dans *Files*
   comme membre du compte ?
3. **Mes publications, ses sources** : *Activités* porte-t-il les
   publications adressées à une activité, rangées par activité ? Un article
   du blog n'a pas de dossier à lui aujourd'hui (ses fichiers sont ceux du
   Mur, 0.66) : le montrer par ses fichiers ?
4. **Stalwart 1.0** (audit, § 3.2) : sans retrait de partage, le chantier
   ne dépend plus de la migration ; elle reste une décision à part.

Tranchées par la clarification du 3 nov., et retirées : où vivent les
fichiers publiés (ils restent dans le Drive du centre) ; les collègues en
écriture et les partages d'écriture (ils restent) ; le dossier TIPE (montré,
tel quel).

## 6. Les lots

1. **La mesure** : les temps du § 3, avant toute chose.
2. **Ce que *Files* lit du Drive du centre** : la liste fermée du § 2.3,
   tenue par le socle ; *Files* n'en lit que les sous-arbres. Ce qui n'y est
   pas se tait — sans toucher à un partage.
3. **La vitesse** : la liste gardée, `FileNode/changes`, la poussée.
4. ***Partagés avec moi* à la manière de Bulwark** : par propriétaire ;
   l'arbre de 0.20.8 se retire.
5. **Mes publications** : la vue, rangée par source.
6. **L'épreuve** : élève, professeur, colleur, direction ; au poste et au
   téléphone ; chaque écran du LMS et du Mur relu, inchangé ; la mesure du
   lot 1 comparée.
