# 0.21 — Les fichiers chez leur auteur

Revient sur le § 8 de 0.20 (« Où vivent les pièces »). Le modèle devient celui
de Google Classroom et de Drive : **un fichier appartient à son auteur, une
publication y renvoie**.

## 1. Le modèle

- **Le fichier d'un professeur vit dans son Files**, sous
  `LMS/<année>/<Matière>/<Catégorie>/` — `LMS/2026-2027/…`.
- **Le fichier d'un espace commun vit dans le Files du groupe de l'espace**
  (`math-mpsi@`, `profs@`), sous `LMS/<année>/<Catégorie>/`. Les membres du
  groupe y écrivent par appartenance, comme pour le calendrier d'une classe
  (FOUNDATIONS, décision 7).
- **Le dossier de l'année porte toutes les pièces des publications de
  l'année.** Attacher se fait depuis l'ordinateur ou **depuis Files** — le
  Files de l'auteur, et celui du groupe dans un espace commun — et un fichier
  choisi dans Files, même déposé une année précédente, **y est copié** :
  l'original reste où il est, et sert les publications qui le portaient.
- **Publier, c'est partager** chaque fichier en lecture aux promotions visées
  et à la direction. Un fichier attaché à plusieurs publications de l'année
  est lu par tous leurs lecteurs réunis.
- **Une pièce programmée** reste non partagée jusqu'à son heure. Le dossier
  `À venir` disparaît.
- **Supprimer une publication** la fait disparaître du LMS. Ses fichiers
  perdent les lecteurs qu'elle leur donnait et restent dans Files, où
  l'auteur les supprime s'il le veut. Aucune question pendant le geste.
- **Retirer une pièce** fait de même pour un seul fichier.
- **Un fichier supprimé dans Files** disparaît des publications qui le
  portaient.

## 2. Qui voit quoi

| rôle | ce qui change |
| --- | --- |
| `tutor` | ses fichiers sont chez lui ; il supprime ses publications, et ses fichiers dans Files |
| `superStaff` | rien : il lit ce qui est publié, par le partage à la direction ; les espaces communs et ce qui attend son heure lui restent fermés |
| `admin` | **ne lit plus les contenus.** Il administre : les catégories, les groupes, les incidents |

**L'administration administre, elle ne lit pas** (FOUNDATIONS, décision 8) :
le privilège de lecture furtive du compte `lms` disparaît avec lui.

## 3. Les départs

Un professeur qui part **perd la connexion, ses données restent** (FOUNDATIONS,
décision 9) : ses fichiers et leurs partages continuent de servir, ses
publications restent lues. Son remplaçant **a son propre espace** et n'hérite
de rien. Le geste `confier` disparaît.

## 4. Ce qui disparaît

- le compte de ressource `lms` et son arborescence ;
- le dossier `À venir` ;
- le geste `confier` de l'administration ;
- le dialogue « garder / supprimer les fichiers » (commits `bd35e2b3`,
  `c2b4efa7`, jamais basculés). La tolérance d'un fichier déjà absent,
  introduite par `bd35e2b3`, reste.

Les deux publications en base sont des essais : elles sont supprimées, sans
migration.

## 5. À mesurer avant le code

Sur des comptes jetables, détruits ensuite, en Stalwart v0.16.19 :

1. un fichier du Files d'un professeur, partagé seul (pas son dossier) à un
   groupe d'élèves : l'élève le lit et le télécharge, sans voir ses voisins ;
2. le Files d'un compte de groupe : un membre y dépose un fichier et le
   partage en lecture à une promotion ;
3. la clé déléguée de l'auteur ouvre à l'heure dite le partage d'un de ses
   fichiers, et d'un fichier du groupe ;
4. un compte fermé à la connexion : ses partages servent toujours ;
5. ce que l'élève voit dans son propre Files des fichiers qu'on lui partage ;
6. une copie dans le dossier de l'année réutilise le contenu du fichier
   d'origine, sans nouveau téléversement.

## 6. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | les six points du § 5 |
| 2 — attacher | téléverser dans Files, choisir dans Files |
| 3 — partager | le partage par fichier, la programmation sans `À venir` |
| 4 — supprimer | publication et pièce, fichiers laissés à l'auteur |
| 5 — sans compte `lms` | l'administration sans lecture, `confier` retiré, le compte `lms` défait |
| 6 — recette | un compte de chaque rôle, sur téléphone et sur poste |

## 7. À trancher

Rien.
