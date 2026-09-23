# Étude — ce que Files sait faire, et ce que le SIS et le LMS en feront

*23 septembre 2026. Tout ce qui suit est **relevé sur l'instance** — schéma
Stalwart v0.16.19, code du socle, configuration en ligne — et non lu dans une
documentation. Les limites annoncées sont donc celles de ce qui tourne.*

## 1. Ce qu'est Files, et ce que ça change

Files **n'est pas un module greffé sur le socle** : c'est la vue d'un stockage
que Stalwart porte lui-même, en JMAP. Le serveur annonce la capacité
`urn:ietf:params:jmap:filenode`, et le socle s'en sert par trois méthodes —
`FileNode/get`, `FileNode/query`, `FileNode/set`.

Trois conséquences qui décident de tout le reste :

- **les fichiers vivent dans le compte de la personne**, comme son courrier.
  Il n'y a pas de dépôt séparé à administrer, à sauvegarder ni à authentifier ;
- **le partage est celui de Stalwart**, donc les mêmes principals que le
  calendrier et les contacts. Ce qu'on apprend à partager ici vaut là-bas ;
- **qui agit agit en son nom.** Le socle ne détient pas de compte de service
  pour les fichiers : un dépôt fait par un professeur est fait *par lui*.

## 2. Ce qu'il sait faire — relevé

**Le gestionnaire est complet.** Le magasin du socle expose : parcourir,
créer un dossier, téléverser un fichier, plusieurs, ou **un dossier entier**,
supprimer, renommer, télécharger (à l'unité ou en lot), déplacer, copier,
coller, dupliquer, favoris, récents, et **annuler la dernière action**.

**L'aperçu sans téléchargement** : PDF (avec une vue mobile dédiée), images,
et même les messages `.eml`.

**Le partage est nominatif et fin.** `FileNode/set` porte un `shareWith` par
principal, et **six droits distincts** :

| droit | ce qu'il ouvre |
| --- | --- |
| `mayRead` | voir et télécharger |
| `mayAddChildren` | déposer dedans |
| `mayRename` | renommer |
| `mayDelete` | supprimer |
| `mayModifyContent` | modifier le contenu |
| `mayShare` | repartager |

C'est **plus fin que Google Drive**, qui ne connaît que lecteur, commentateur,
éditeur et propriétaire. La révocation se fait en posant `null` — un geste,
pas un écran de gestion.

**Les groupes de classe existent déjà, et ils sont à jour.** L'annuaire porte
**neuf comptes `Group`** — `mp1`, `mp2`, `mps`, `mpsi1` à `mpsi4`, `ecs1`,
`ecs2` — créés le 9 sept., et **194 comptes y sont rattachés**. Effectif par
effectif, la correspondance avec les classes du SIS est exacte :

```
annuaire   ecs1 7  ecs2 12  mp1 28  mp2 29  mps 32  mpsi1 23  mpsi2..4 21
SIS        ECS1 7  ECS2 12  MP1 28  MP2 29  MP*  32  MPSI1 23  MPSI2..4 21
```

**Et c'est le SIS qui les tient.** `lib/sis/poussee.ts` cherche la classe
parmi les comptes `Group`, pose `memberGroupIds` sur la personne, et signale
`groupe_absent` en réserve si la classe manque à l'annuaire — sans faire
échouer le reste. Le rattachement se refait donc à chaque poussée.

**Et ils sont partageables.** Vérifié par `Principal/get` : les neuf groupes
apparaissent comme principals de type `group`, chacun avec son identifiant.
Partager un dossier avec `h`, c'est le partager à toute la MP2.

**L'édition bureautique en ligne est prévue.** Le socle implémente WOPI
(`/api/wopi/…`, jetons de 6 h) et sait parler à Collabora, OnlyOffice ou
EuroOffice par leur `discovery`. **Ce n'est pas configuré** : `wopiHostUrl`
est vide, et il faudrait faire tourner un de ces serveurs.

## 3. Ce qu'il ne sait pas faire

À dire d'emblée, parce que c'est là que la comparaison avec Drive se joue :

- **aucun lien public.** Rien ne se partage à « toute personne disposant du
  lien ». Le partage passe par un compte du centre, toujours ;
- **aucune version antérieure, aucune corbeille.** Un fichier écrasé est
  écrasé, un fichier supprimé est supprimé ;
- **aucun commentaire, aucune annotation** ;
- **25 Mo par fichier** (`FileStorage.maxSize`). Suffisant pour un sujet, un
  corrigé, un scan ; insuffisant pour une vidéo ;
- **aucun quota par compte** n'est posé (`quotas: {}`). Le nombre de fichiers
  et de dossiers est illimité. C'est un risque de disque, pas une fonction.

## 4. La comparaison demandée

|  | Google Drive + Classroom | Files + socle |
| --- | --- | --- |
| stockage | service séparé, compte Google | **dans le compte du centre**, avec le courrier |
| partage nominatif | 4 rôles | **6 droits** combinables |
| partage à un groupe | oui (Google Groups) | **oui, et les neuf classes y sont déjà** |
| lien public | oui | **non** |
| versions | oui | non |
| commentaires | oui | non |
| édition en ligne | native | WOPI — *serveur à poser* |
| taille | 5 To | **25 Mo** |
| copie par élève d'un devoir | native (Classroom) | **à construire** |
| remise / rendu / notation | native (Classroom) | **à construire** |
| dépendance extérieure | Google | **aucune** |

> **Ce que Classroom ajoute à Drive est un *flux de travail*** : distribuer
> une copie par élève, relever, rendre annoté, reprendre la main sur le
> document à l'échéance. Ce flux est pédagogique : il revient au **LMS**, et
> Files est le stockage sur lequel il s'appuie.

## 5. Ce que le SIS et le LMS en feront

Le partage se fait entre les deux modules selon ce qu'ils tiennent : le
**SIS** tient la scolarité — les personnes, les classes, les groupes, le
bulletin ; le **LMS** tiendra la pédagogie — ce qu'un professeur distribue et
ce qu'un élève rend.

**Point de départ : aucun des deux ne touche à un fichier aujourd'hui.** Le
bulletin est composé par Typst et **rendu en flux**, sans jamais toucher le
disque (`lib/sis/typst.ts` : « Pas de fichier »). Le terrain est vierge : rien
à défaire.

### Au SIS

**Les groupes de classe** — déjà faits (§ 2). La poussée les tient à jour ;
c'est ce que le SIS apporte à tout usage de Files, et au LMS en premier.

**Le bulletin déposé plutôt que servi.** Aujourd'hui le bulletin se retire par
un jeton à usage unique. Il pourrait, au gel, être **déposé dans le Files de
l'élève** — il l'y retrouve sans jeton, sans délai, et avec les années
précédentes à côté.

*Ce qu'il faut* : trancher si un bulletin gelé est un document qu'on garde
(il l'est, § règles 16/20) et accepter qu'il occupe de la place.

### Au LMS

Trois usages, du moins cher au plus cher. Aucun n'est un écran du SIS.

**a. Les ressources d'une classe.** Un dossier par classe, partagé **en
lecture seule** avec le groupe de la classe. Le professeur y dépose sujets et
corrigés depuis Files ; les élèves les voient dans leur propre Files.

*Ce qu'il faut* : **rien de plus que ce qui existe**. Un professeur peut le
faire aujourd'hui, à la main, depuis Files — avant que le LMS existe.

**b. La boîte de dépôt d'un devoir.** Un dossier par devoir, partagé avec le
groupe classe en `mayAddChildren: true` et `mayRead: false`. **Mesuré le
23 sept.** sur des comptes jetables (un professeur, deux élèves, un groupe) :

| constat | résultat |
| --- | --- |
| l'élève voit le dossier | **non** — `notFound` au `get`, absent du `query` |
| l'élève y dépose, l'identifiant du dossier connu | **oui** — blob de son propre compte, `FileNode/set` dans le compte du professeur |
| l'élève voit la copie d'un autre | **non** |
| l'élève voit **sa propre** copie | **non** — elle hérite du `mayRead: false` du dossier |
| l'élève s'accorde `mayRead` sur sa copie | **non** — `forbidden` |
| le professeur pose `mayRead` pour cet élève sur sa copie | **oui** — l'élève la voit, les autres non ; le dossier, lui, reste `notFound` |
| le professeur voit toutes les copies | **oui** |

Le dépôt « sans voir les autres » tient donc au serveur, mais **à l'aveugle** :
l'élève ne trouve pas le dossier et ne revoit pas ce qu'il a rendu. Ce qui
le lui rend est un geste par copie — un `mayRead` nominatif posé après le
dépôt — et c'est l'application qui le fait, pas Files.

Deux écarts à connaître :

- **Stalwart s'écarte du draft** (`draft-ietf-jmap-filenode-14`, § Access
  Control) : le draft rend visible, `mayRead: false`, tout ancêtre d'un nœud
  lisible ; ici le dossier reste introuvable ;
- **le socle ne sait pas déposer chez un autre**, quels que soient les
  droits : `uploadFile` crée toujours le nœud dans le compte de l'utilisateur
  (`stores/file-store.ts`, `createFileNode`), avec l'identifiant préfixé du
  dossier partagé. Un blob envoyé directement vers le compte du professeur
  est d'ailleurs refusé à l'usage (« You do not have access to blobId ») :
  la voie qui passe est le blob du compte de l'élève.

*Ce qu'il faut* : un écran du LMS qui connaît l'identifiant du dossier,
dépose au nom de l'élève, puis fait poser par le professeur le `mayRead` de
chaque copie à son auteur.

**c. Les pièces d'une séance ou d'une colle.** Un sujet de colle, un énoncé
attaché à une séance. Même mécanisme que (a) ; le LMS les rattache à la séance
ou à la colle que le SIS a posée à l'emploi du temps.

## 6. Ce qu'il faut décider avant de commencer

**1. Rien, du côté des groupes.** ~~C'était le verrou.~~ Il n'existe pas :
les groupes sont là, à jour, maintenus par la poussée, et partageables.

**2. Le quota.** Aucun n'est posé. Ouvrir le dépôt de fichiers à 246 comptes
sans limite est une décision de disque qu'il vaut mieux prendre avant qu'après.

**3. Les 25 Mo.** La limite est réglable (`FileStorage.maxSize`). La question
n'est pas technique : jusqu'où veut-on que le centre héberge ?

**4. L'édition en ligne.** Elle demande un serveur de plus (Collabora ou
OnlyOffice). À ne poser que si quelqu'un en a l'usage — c'est un service à
maintenir, pas une case à cocher.

## 7. Ce que je recommanderais

> **Correction du 23 sept., même jour.** La première version de cette étude
> affirmait qu'aucun groupe n'existait et en faisait le verrou du sujet. C'était
> faux : je l'avais déduit d'un relevé mal fait — un `--fields name` qui
> n'incluait pas `@type` — au lieu de le mesurer. Sadik l'a relevé en citant
> `mp2@mpstar.ma`. La leçon est celle du dépôt : **une affirmation sur l'état
> d'un serveur se mesure, elle ne se déduit pas d'une commande dont on n'a pas
> lu la sortie.**

**(a) est disponible aujourd'hui, sans une ligne de code.** Un professeur qui
dépose un dossier dans son Files et le partage à `mp2@mpstar.ma` en lecture a
distribué une ressource à toute sa classe. Ça mérite d'être essayé avant
d'être programmé : c'est la meilleure façon de savoir ce qu'il manque
vraiment.

**(b) demande un écran du LMS**, et plus qu'un réglage de droits : le dépôt
se fait à l'aveugle (§ 5), et la vue de l'élève sur sa copie se pose copie par
copie. Ensemble, (a) et (b) couvrent l'essentiel de ce que
Classroom sert au quotidien — distribuer et relever — sans dépendre de
personne.

**Côté SIS**, le seul usage est le bulletin déposé (§ 5) ; il ne demande
aucun écran nouveau, seulement une décision de conservation.

**Ne pas imiter Drive.** L'absence de lien public n'est pas un manque ici :
dans un centre, un document se partage à des personnes qu'on connaît. Ce qui
manque vraiment — les versions — se contourne en déposant sous un nom daté,
et vaut d'être posé comme limite assumée plutôt que comblé à la hâte.
