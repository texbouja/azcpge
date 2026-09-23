# Étude — ce que Files sait faire, et ce que le SIS pourrait en faire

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

**Les principals peuvent être des groupes.** Le type que le socle manipule
porte `'individual' | 'group' | 'resource' | 'location'`, et Stalwart connaît
une variante de compte `Group` avec un `memberGroupIds` sur chaque compte.
**Aucun groupe n'existe aujourd'hui** — les 246 comptes sont des `User` — mais
le mécanisme est là.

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
| partage à un groupe | oui (Google Groups) | oui — *les groupes restent à créer* |
| lien public | oui | **non** |
| versions | oui | non |
| commentaires | oui | non |
| édition en ligne | native | WOPI — *serveur à poser* |
| taille | 5 To | **25 Mo** |
| copie par élève d'un devoir | native (Classroom) | **à construire** |
| remise / rendu / notation | native (Classroom) | **à construire** |
| dépendance extérieure | Google | **aucune** |

> **Ce que Classroom fait et que Drive ne fait pas est un *flux de travail*,
> pas un stockage** : distribuer une copie par élève, relever, rendre annoté,
> reprendre la main sur le document à l'échéance. Files n'a pas à l'imiter —
> c'est le SIS qui porterait ce flux, et Files serait ce sur quoi il s'appuie.

## 5. Ce que le SIS pourrait en faire

**Point de départ : le SIS ne touche à aucun fichier aujourd'hui.** Même le
bulletin n'en est pas un — il est composé par Typst et **rendu en flux**, sans
jamais toucher le disque (`lib/sis/typst.ts` : « Pas de fichier »). Le terrain
est donc vierge, et c'est une chance : rien à défaire.

Quatre usages, du moins cher au plus cher :

### a. Les ressources d'une classe — le moins cher, le plus immédiat

Un dossier par classe, partagé **en lecture seule** avec le groupe de la
classe. Le professeur y dépose sujets et corrigés depuis Files ; les élèves
les voient dans leur propre Files, sans qu'on écrive une ligne d'interface.

*Ce qu'il faut* : que les groupes existent et suivent les classes.

### b. La boîte de dépôt d'un devoir — et c'est ici que les six droits paient

Un dossier par devoir, partagé avec le groupe classe en
`mayAddChildren: true` et **`mayRead: false`**. Chaque élève peut y déposer sa
copie **sans voir celles des autres**. Google Drive **ne sait pas exprimer
ça** : y déposer sans voir demande un formulaire tiers.

*Ce qu'il faut* : les groupes, et un écran qui crée le dossier au bon endroit.

### c. Le bulletin déposé plutôt que servi

Aujourd'hui le bulletin se retire par un jeton à usage unique. Il pourrait, au
gel, être **déposé dans le Files de l'élève** — il l'y retrouve sans jeton, sans
délai, et avec les années précédentes à côté.

*Ce qu'il faut* : trancher si un bulletin gelé est un document qu'on garde
(il l'est, § règles 16/20) et accepter qu'il occupe de la place.

### d. Les pièces d'une séance ou d'une colle

Un sujet de colle, un énoncé attaché à une séance. Techniquement identique à
(a) ; c'est un choix d'écran, pas de mécanisme.

## 6. Ce qu'il faut décider avant de commencer

**1. Les groupes — qui les crée, et d'après quoi.** C'est le verrou de (a) et
(b). Le SIS connaît les classes et les inscriptions ; il serait la source de
vérité, et poserait les groupes dans l'annuaire comme il y pose déjà les
comptes. C'est un mécanisme à écrire, du même genre que la poussée existante.

**2. Le quota.** Aucun n'est posé. Ouvrir le dépôt de fichiers à 246 comptes
sans limite est une décision de disque qu'il vaut mieux prendre avant qu'après.

**3. Les 25 Mo.** La limite est réglable (`FileStorage.maxSize`). La question
n'est pas technique : jusqu'où veut-on que le centre héberge ?

**4. L'édition en ligne.** Elle demande un serveur de plus (Collabora ou
OnlyOffice). À ne poser que si quelqu'un en a l'usage — c'est un service à
maintenir, pas une case à cocher.

## 7. Ce que je recommanderais

**Commencer par (a) et (b), qui ne demandent qu'une chose : les groupes.**
Ensemble, ils couvrent l'essentiel de ce que Classroom sert au quotidien —
distribuer et relever — sans dépendre de personne, et sans écrire d'interface
de fichiers puisque Files existe déjà.

**Ne pas imiter Drive.** L'absence de lien public n'est pas un manque ici :
dans un centre, un document se partage à des personnes qu'on connaît. Ce qui
manque vraiment — les versions — se contourne en déposant sous un nom daté,
et vaut d'être posé comme limite assumée plutôt que comblé à la hâte.
