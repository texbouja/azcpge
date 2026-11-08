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

Ce que cela fixe : **aucun écran du LMS ou du Mur ne perd l'accès dont il a
besoin**, et Stalwart reste celui qui l'assure. Le chantier porte sur ce que
*Files* montre, sur sa vitesse — et sur **le partage lui-même, là où il est
mal fait** (Sadik : « l'ancien système des partages est suboptimal », § 3).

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
| *Partagés avec moi* | ce qu'une personne a partagé, **rangé par propriétaire** (« Fichiers de Mme X ») — dans *Files*, ou en publiant (§ 2.4) ; et, du Drive du centre, la liste du § 2.3 |

Rien d'autre : ni dépôt de colle, ni porte, ni pièce du cahier. **Ils
restent partagés** ; *Files* ne les montre pas.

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
```

Le Mur n'y entre pas : ce qui y paraît est à la plateforme (Sadik, 7 nov.,
ci-dessous).

**Un vrai dossier, chez l'auteur** (Sadik, 3 nov. : « le but est que
l'auteur puisse éditer depuis *Files*, la mise à jour se faisant
automatiquement ; stocker dans un partage commun nous ferait retomber dans
le problème source ») : `Mes publications` est un dossier de **son propre
compte**, où vit chaque publication, son texte et ses pièces. Ce qu'il y
change, la plateforme le montre aussitôt ; il le partage, par le calcul du
§ 3, à son public.

**La disposition juridique** (Sadik, 3 nov. : « si l'auteur supprime, le
contenu disparaît de la plateforme. Ces derniers jours ce point a commencé à
être évoqué dans les couloirs. Ils y ont droit. ») : **ce qu'un auteur
publie lui appartient**. Il le retire en le supprimant de ses fichiers ; la
plateforme ne garde rien de ce qu'il a retiré. *Corrigé le 8 nov.* : ce
qu'il laisse survit à son départ et passe à un compte de service, servi au
nom du service aux élèves ; son remplaçant le lit sans le modifier.
Sadik, le même jour, en donne le fond : « La plateforme n'est au final pas
un site web qui offre du contenu et le pérennise, c'est un espace de
communication qui s'appuie sur les us du métier au quotidien, et dans le
métier, un prof n'est pas obligé de fournir son cours à la direction. »
C'est la suite de 0.20.7 — un professeur peut fermer une publication à la
direction. C'est un arbitrage : il entre dans `FOUNDATIONS.md` au lot qui
le met en œuvre, avec ces mots. Ce qu'il renverse :

- `confier` (0.20) ne transmet plus les publications d'un professeur qui
  part à son remplaçant : elles passent au compte de service (8 nov.) ;
Elle ne vaut que pour **le LMS**. Sadik, 7 nov. : « le prof est *tenu* de
publier des documents pédagogiques pour les élèves mais il conserve le
choix de ne pas laisser la direction y accéder. Le Mur est un espace de
publication non obligatoire et tout ce qui y entre doit se faire par choix
mais ne peut plus être retiré. » Les articles, les tutoriels et les
annonces du Mur sont **à la plateforme** : leur auteur les réédite, il ne
les retire pas ; qui tient le Mur les retire. La règle de 0.36.2 tient — la
copie de l'article dans le compte `lms` fait foi, la base en garde le
reflet.

**Supprimer depuis le LMS** envoie la publication, son dossier
compris, à **la corbeille, 30 jours** (Sadik, 3 nov.) ; l'auteur l'y
reprend. **Supprimer dans *Files*** est le geste de l'auteur sur ses
fichiers : Stalwart 0.16.24 n'a pas de corbeille, il est sans retour — la
fenêtre de suppression de *Files* le dit, quand le dossier porte une
publication.

### 2.3 Du Drive du centre, ce qui se montre dans *Files*

Une liste fermée, que le socle tient, et non une règle devinée d'un
partage :

| | pour qui | dans *Files* |
| --- | --- | --- |
| `eleves/<élève>/TIPE/<année>` | l'élève (il y dépose), son encadrant, la direction | montré |
| `Programmes`, `Témoignages`, `Sujets de concours` | promotions, professeurs, direction | **montré, éditable par qui en a le droit** (Sadik, 3 nov. : « les fichiers doivent rester physiquement accessibles ; les éditer depuis *Files* au lieu de chercher dans des écrans ») |
| `communs/<matière>-<niveau>` | les professeurs d'une matière | **montré**, espace d'équipe adossé à un partage visible (Sadik, 3 nov.) |

Les publications n'y sont plus : elles vivent chez leur auteur (§ 2.2). Tout
le reste du Drive du centre — dépôts de colle, pièces du cahier, portes — se
tait dans *Files*. Le socle donne à *Files* les racines qu'il
montre ; *Files* ne lit du compte `lms` que leurs sous-arbres
(`FileNode/query` par `ancestorId`, que 0.16.24 tient) — et plus ses
752 nœuds.

### 2.4 Une publication a son dossier, et son texte est un fichier

Sadik, 3 nov. (le Mur en sort le 7 nov., § 2.2) : « Une publication dans LMS ou Mur, basée sur du contenu
éditable dans la plateforme (markdown), doit pouvoir s'adosser sur un
fichier physique au lieu de résider entièrement dans la base et donc n'être
éditable que dans son écran. Une publication a son dossier, logé là où il
faut, partagé par son auteur avec tout le public qu'il désigne
(explicitement ou implicitement). »

**Ce qui vit aujourd'hui en base seule** (relevé du 3 nov.) :

| contenu | lignes | caractères | fichier aujourd'hui |
| --- | --- | --- | --- |
| description d'une publication du LMS | 25 | 3 497 | aucun |
| texte d'une annonce du Mur | 10 | 10 538 | aucun |
| planche de colle | 230 | 155 660 | aucun — **reste en base** (Sadik, 3 nov. : agrégations, exports PDF de centaines de planches) |
| article du blog, tutoriel | 15 | 214 765 | **une copie qui fait foi** (0.36.2), dans le compte `lms` ; la colonne en est le reflet, pour la recherche — **reste ainsi** : le Mur est à la plateforme (§ 2.2) |
| document publié (0.32.5) | — | — | un `.md` de *Contenu*, chez l'auteur |
| messages d'un fil, objectifs d'une activité | 44, 159 | — | aucun — ce ne sont pas des publications |

**Le modèle** : une publication du LMS a **un dossier**, dans
*Mes publications* de son auteur (§ 2.2), partagé au public qu'il désigne — classes, activités, personnes,
ou, implicitement, la direction (0.20.7) ; son texte est **un fichier
Markdown de ce dossier**, qui fait foi ; ses pièces y sont à côté. L'écran
du LMS rend ce fichier ; *Files* l'ouvre dans l'éditeur Markdown ;
l'un et l'autre écrivent le même fichier.

**À l'épreuve des autres dispositions du chantier :**

| disposition | ce que le § 2.4 y change | tranché ou à trancher |
| --- | --- | --- |
| *Files* ne montre que les partages explicites (§ 2.1) | le dossier d'une publication **est** un partage explicite de son auteur : il se montre à son public, sous *Partagés avec moi*, rangé par propriétaire. Le défaut de 0.20.8 (des dossiers sans nom de qui) disparaît avec le rangement par propriétaire, non avec le silence | tranché : montré (§ 2.3) |
| la vitesse (§ 4) | un élève lira, dans le Drive du centre, les dossiers de ses publications : plus qu'une liste fermée de trois racines, moins que 752 nœuds ; l'écran du LMS lit un fichier à chaque vue | la liste gardée et `FileNode/changes` valent pour les deux ; le socle garde le rendu d'un fichier par son `blobId` |
| la limite de 32 destinataires (§ 3) | « tout le public qu'il désigne » : une activité de plus de ≈ 29 élèves, ou une annonce à des personnes, ne tient pas élève par élève | **préalable** : le groupe Stalwart par activité (§ 3, 3) passe avant la bascule des publications d'activité ; le Mur n'en dépend plus (§ 2.2) |
| le Mur sert ses fichiers par le socle, sans partage (0.66) | rien : le Mur garde son modèle | tranché (Sadik, 7 nov.) : **le Mur reste à la plateforme**, ses fichiers servis par le socle (0.66) ; il ne passe pas chez l'auteur |
| le calcul unique (§ 3, 1) | « partagé par son auteur » : le partage voulu se calcule de la base, comme pour le LMS, et s'écrit au nom de l'auteur | tranché |
| la corbeille (§ 3, 7) | supprimer dans *Files* ôte la publication de la plateforme | tranché : c'est le droit de l'auteur (§ 2.2) ; le LMS montre « retirée par son auteur » à qui l'avait, sans rien garder ; supprimer au LMS va à la corbeille, 30 jours |
| deux éditeurs, un fichier | l'écran et *Files* écrivent le même `.md` ; sans verrou, le dernier l'emporte | l'enregistrement compare le `blobId` lu à celui du serveur ; un écart refuse et le dit |
| la recherche, le temps de lecture | ils lisent aujourd'hui la colonne (`lms_articles.texte`), reflet du fichier — une valeur recopiée (AGENTS.md) | tranché (Sadik, 3 nov.) : pour l'heure, la recherche de Stalwart dans les fichiers **et** le contenu de la base, pour qui a le droit de voir ; un vrai moteur d'indexation viendra à part |
| les archives (0.20.1, 0.20.9) | le fichier se rabat en lecture avec son dossier | tranché, par le calcul unique |
| les planches de colle | 230 planches, le plus gros contenu en base | tranché : elles restent en base |
| la bascule | chaque texte en base devient un fichier ; les dossiers de publication du Drive du centre (48) passent chez leur auteur — `FileNode/copy` entre comptes, que 0.16.24 tient (`tests/src/jmap/files/acl.rs`) — et la base suit leurs nouveaux identifiants | migration nommée, sauvegarde d'abord, le code qui tolère les deux formes déployé avant ; l'original ne s'efface qu'une fois la copie vérifiée, octet par octet, dans un passage à part |
| le compte de l'auteur partagé à des groupes | un élève devra voir le compte de chaque professeur qui lui publie ; or un membre de groupe n'entrait dans un compte partagé qu'à la réécriture de ses appartenances (0.21 — la raison des portes) | **préalable**, à mesurer sur 0.16.24 (§ 3, 4) avant toute bascule |
| la vitesse, encore | les comptes partagés se multiplient : un par professeur qui publie à l'élève | lus en parallèle, gardés, mis à jour par `FileNode/changes` (§ 4) ; mesuré au lot 1 sur un élève de MP |
| les publications d'espace (`communs/`) | elles sont à l'équipe, non à une personne | elles restent dans l'espace commun, visible (§ 2.3) |

## 3. Le partage lui-même : ce qui se corrige

Garder Stalwart comme gardien des accès n'oblige pas à garder la façon dont
on y écrit. Ce qui ne va pas, relevé dans les chantiers et l'audit :

| défaut | où | effet |
| --- | --- | --- |
| **sept écrivains**, chacun sa règle | `appliquerLePartage`, `partagerLesCollesALaDirection`, `cahier-pieces`, `rabattreLesArchives` / `rouvrirLesArchives`, `repartager` (TIPE), `tenirLaRacine`, `poserLArborescence` | une règle d'accès ne se lit nulle part en entier ; un oubli se découvre à l'usage — `Colles` lu d'un niveau seulement (0.20.8), une archive rouverte aux pièces restées en lecture (0.20.9) |
| **posé au geste, jamais vérifié** | partout | un geste qui échoue à moitié laisse un partage faux, que rien ne rattrape — sauf, au cas par cas, une tâche de nuit (TIPE) ou la visite suivante (Colles, archives) |
| **la limite de 32 destinataires** par nœud | publications à des cohortes, élève par élève (0.20.1) | une cohorte de plus de ≈ 29 élèves hors d'une classe entière ne se publie pas |
| **la copie à la création** | un nœud né sans partage recopie celui de son parent | un droit retiré au dossier reste sur ce qui y est né — d'où les pièces posées avec un partage explicite, et leur réécriture à chaque changement |
| **les portes `entrees/<groupe>`** | 0.21 | un contournement : sans elles, un membre de groupe ne voit pas le compte `lms` |
| **les espaces communs** | `communs/<matière>-<niveau>`, partagés à la main | l'imitation, dossier par dossier, de ce qu'un groupe Stalwart fait nativement |
| **repartager depuis *Files*** | l'auteur détient `mayShare` sur sa publication | un partage ajouté dans *Files* sur un dossier du LMS s'efface au prochain geste du LMS, sans le dire (`appliquerLePartage` réécrit tout) |
| **supprimer efface** | `supprimerPublication` | sans retour ni corbeille (`docs/misuse/2026-10-23-…`) |

**Ce qui est proposé :**

1. **Un seul calcul** : pour chaque nœud que le LMS, le Mur ou le SIS
   tiennent, le partage **voulu** se déduit de la base, par une fonction
   unique, par genre de nœud (publication, pièce, dépôt de colle, pièce du
   cahier, TIPE, racine du Mur, dossier de professeur, espace). Les sept
   écrivains l'appellent ; aucun n'écrit plus un partage à sa façon.
2. **Une réconciliation** : chaque nuit, et à la demande, le partage voulu
   se compare au partage posé ; l'écart se dit, puis se corrige — comme la
   copie des rôles dans Stalwart (0.15). Un relevé à blanc d'abord.
3. **La limite des destinataires** : mesurer sur 0.16.24 ce que coûte un
   groupe Stalwart par cohorte (le temps qu'un membre neuf met à y lire — la
   raison des portes) ; à défaut, relever `maxShares` en connaissant ce
   qu'il touche (calendriers, carnets).
4. **Les portes** : vérifier si elles servent encore sur 0.16.24 ; sinon,
   les retirer.
5. **Les espaces d'équipe** : éprouver un groupe Stalwart et ses fichiers
   (doc *Sharing*, audit § 3.1) à la place de `communs/`, qui restent
   montrés dans *Files* (Sadik, 3 nov.).
6. **Le partage du LMS et celui de l'auteur se côtoient** : le dossier
   d'une publication est à son auteur, qui peut le partager lui-même dans
   *Files*. Le calcul n'écrit que les entrées qu'il tient (le public
   désigné au LMS ou au Mur) et garde celles que l'auteur a posées ; la
   fenêtre de partage de *Files* distingue les deux.
7. **Supprimer garde** : une publication supprimée au LMS va à la
   corbeille, 30 jours, et se rétablit (Sadik, 3 nov.). Au Mur, l'auteur
   ne retire rien ; qui tient le Mur retire, et rétablit (§ 2.2).

Chaque changement de cette section touche des droits en production : il se
fait **par étape nommée, sauvegarde d'abord, relevé avant et après**, et
chaque écran du LMS et du Mur se relit à la fin de l'étape.

## 4. La vitesse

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

## 5. Ce qui se garde

- **Stalwart, gardien des accès** : les écrans du LMS et du Mur lisent par
  leurs partages ; un changement du § 3 ne leur ôte aucun accès voulu.
- **Les fichiers** : aucun ne se déplace, ne se recopie ni ne se supprime
  hors du lot 10, qui copie, vérifie, puis efface dans un passage à part ;
  les dix orphelins de l'audit (§ 2) restent où ils sont, à Sadik de dire.

## 6. Les questions

**Réponses de Sadik, 3 nov.**

| | |
| --- | --- |
| les espaces communs | adossés à un partage visible dans *Files* |
| programmes, témoignages, sujets | montrés dans *Files* à tous ceux qui les lisent, éditables par qui en a le droit |
| les publications | un dossier, partagé à son public ; leur texte, un fichier (§ 2.4) |
| Stalwart | **on reste sur la version posée** ; le chantier se lance **en période de basse activité** |
| supprimer une publication | **la corbeille, 30 jours** |

Tranchées auparavant : les fichiers publiés restent dans le Drive du
centre ; les partages d'écriture restent ; le dossier TIPE se montre tel
quel.

**Nées du § 2.4, tranchées le 3 nov.** : le dossier d'une publication vit
chez son auteur, qui peut le supprimer (§ 2.2) ; les planches de colle
restent en base ; la recherche combine Stalwart et la base, pour qui a le
droit de voir ; la corbeille garde 30 jours.

**La règle de 0.36.2** : la réponse du 3 nov. (« c'était effectivement une
mauvaise décision vu l'évolution des opinions ») portait sur les cours ; le
plan l'avait étendue au blog. **Sadik, 7 nov.** : elle tombe pour le LMS,
elle tient pour le Mur — articles, tutoriels, annonces sont à la
plateforme, et ne se retirent pas par leur auteur (§ 2.2).

## 7. Les lots

**En période de basse activité** (Sadik, 3 nov.), et dans cet ordre : ce
qui touche aux droits ou déplace un contenu (lots 5 à 10) ne commence
qu'avec elle.

1. **La mesure et le relevé** : les temps du § 4 ; chaque nœud partagé du
   Drive du centre, son partage, la règle qui l'explique — ou aucune.
2. **Ce que *Files* lit du Drive du centre** : la liste fermée du § 2.3 ;
   le reste se tait.
3. **La vitesse** : la liste gardée, `FileNode/changes`, la poussée.
4. ***Partagés avec moi* à la manière de Bulwark** : par propriétaire ;
   l'arbre de 0.20.8 se retire.
5. **Le calcul unique** (§ 3, 1) : la fonction par genre de nœud, éprouvée
   contre le relevé du lot 1 ; les écrivains y passent un à un.
   *7 nov.* — d'abord à blanc : la tâche `partages` relève, règle par
   règle, le partage voulu contre le partage posé, et les nœuds partagés
   que rien n'explique ; elle n'écrit rien. Les règles sont celles des
   écrivains, appelées telles quelles.
6. **La réconciliation** (§ 3, 2) : à blanc, puis pour de vrai.
7. **Les mesures sur Stalwart** (§ 3, 3 à 5) : groupes, portes — un compte
   personnel partagé à un groupe, vu par un membre aussitôt ou non —,
   `maxShares` ; chacune tranchée avec Sadik avant d'être appliquée. **Le
   lot 10 en dépend.**
   *8 nov.* — mesuré (`mesures.md`) : un compte neuf partagé à un groupe
   n'est vu des membres qu'après un changement de leur appartenance ; un
   partage direct, aussitôt ; le compte d'un groupe est vu de ses membres ;
   `maxShares` = 42. À trancher avant le lot 10.
8. **Les garde-fous** (§ 3, 6 et 7) : le partage depuis *Files*, la
   suppression.
   *8 nov.* — **La corbeille** : supprimer au LMS met la publication en
   corbeille, trente jours (`lms_corbeille`, migration 0175) : ce qu'elle
   est en base, table par table, fil compris ; son dossier, à son auteur
   seul. *LMS › Mes cours › Corbeille* la rétablit, public et pièces
   compris. Au terme (tâche de nuit `corbeille`, 5 h 50), la ligne
   s'efface et le dossier se range sous `À ranger/` — aucun fichier ne
   s'efface. **Le partage de l'auteur** : le LMS retient ce qu'il pose sur
   le dossier (`partage_pose`, migration 0176) et ne réécrit que cela ; ce
   que l'auteur partage lui-même dans *Files* reste.
9. **Mes publications** : la vue, rangée par source.
   *8 nov.* — *Mes publications* est un dossier de *Mes fichiers*, comme
   `Contenu`, rangé par matière puis catégorie. *Files* prévient avant de
   supprimer un dossier qui porte une publication (« elle disparaîtra pour
   ses lecteurs, sans retour possible ») ; la nuit, une publication dont
   l'auteur a supprimé le dossier quitte le LMS sans rien garder — sur la
   seule absence que Stalwart déclare, jamais sur une panne.
10. **Chez l'auteur** (§ 2.2, 2.4) : la disposition juridique dans
    `FOUNDATIONS.md` ; le code qui lit les deux formes ; puis, par migration
    nommée, chaque publication dans *Mes publications* de son auteur, son
    texte en fichier — le LMS seul, le Mur restant à la plateforme ;
    l'original effacé dans un passage à part, la copie vérifiée.
    *8 nov.* — en étapes, chacune déployée seule, aucune ne cassant la
    précédente :
    - **10.1 La disposition** : `FOUNDATIONS.md` reçoit l'arbitrage du
      3 nov., borné au LMS (7 nov.) ; relu par Sadik avant le commit.
    - **10.2 Le compte neuf** : une table retient chaque couple compte /
      groupe déjà vu ; au premier partage d'un compte vers un groupe, le
      socle retire puis remet l'appartenance des membres (Sadik, 8 nov.) ;
      la nuit rattrape un échec. Sans effet tant que tout vit dans `lms`.
      *Fait le 8 nov.* : `faireVoirAuxGroupes` et `lms_groupes_vus`
      (migration 0177) ; branchée par 10.4, rattrapée la nuit par la tâche
      `partages`.
    - **10.3 Les deux formes** : `lms_publications` dit dans quel compte vit
      le dossier (`lms` par défaut) ; chaque lecteur et chaque écrivain lit
      cette colonne. Déployé avant toute copie.
      *Fait le 8 nov.* : `lms_publications.compte` (migration 0178) ;
      `surSonCompte` dans chaque fonction qui touche une publication, les
      archives, la reprise de pièces ; l'écran lit les pièces dans le compte
      du dossier. **Restent pour 10.4**, qui agiront au nom de l'auteur :
      la conversion bureautique, le relevé et sa réparation, la réouverture
      d'une archive (compte des tâches aujourd'hui) ; et une pièce reprise
      d'un autre compte (son blob) est à éprouver.
    - **10.4 Le neuf chez l'auteur** : une publication créée l'est dans
      *Mes publications* de son auteur, partagée par le calcul unique.
      *Fait le 8 nov.* : une publication de cours se crée dans
      `Mes publications/<matière>/<catégorie>/<titre>` du compte de son
      auteur ; celle d'un espace commun reste dans l'espace. Le remède
      (10.2) suit chaque partage, la nuit le rattrape. Agissent au nom de
      l'auteur pour son dossier : la conversion bureautique (l'adresse
      signée dit au nom de qui lire), le relevé et sa réparation (par
      identifiant, rien d'autre de ses fichiers), la réouverture d'une
      archive. Une pièce reprise d'un autre compte s'y recopie. Au terme de
      la corbeille, un dossier chez son auteur y reste.
    - **10.5 La copie** : chaque publication existante, par migration
      nommée, copiée chez son auteur (`FileNode/copy`), vérifiée, la base
      suivant ; puis, dans un passage à part, l'original rangé à part.
    - ~~**10.6 Le texte en fichier**~~ — *écartée le 8 nov.* (Sadik) : la
      description d'une publication reste en base.

11. **L'épreuve** : élève, professeur, colleur, direction ; au poste et au
    téléphone ; chaque écran du LMS et du Mur relu ; la mesure du lot 1
    comparée.

    *8 nov.* — levée avec les autres recettes (Sadik, 7 nov.) : l'usage en
    tient lieu. Les originaux des publications copiées se rangent à part
    après une journée d'usage, le 9 nov.
## Clôture

**Clos le 8 nov. 2026.** Lots 1 à 9 et 10.1 à 10.5 faits ; 10.6 écartée ;
11 levée. Les originaux des 55 publications copiées chez leurs auteurs
(159 nœuds) sont rangés sous `À ranger/`, sans partage — rien d'effacé.
Dernier relevé : aucun écart, aucun nœud sans règle. La suite, si elle
vient, est 0.42.1 (gelé).
