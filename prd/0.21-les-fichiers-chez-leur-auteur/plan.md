# 0.21 — Les fichiers chez leur auteur

Revient sur le § 8 de 0.20 (« Où vivent les pièces »). Le modèle devient celui
de Google Classroom et des Drive partagés de Google : **un fichier appartient
à son auteur, une publication y renvoie** — et le fichier vit dans le **Drive
du centre**, un seul compte de fichiers, dans le dossier de son auteur.

## 1. Pourquoi le Drive du centre, et pas le Files de chacun

Le premier projet rangeait chaque fichier dans le Files personnel de son
auteur. La mesure du lot 1 l'a écarté (journal, 25 sept.) : dans la version
posée de Stalwart, un élève ne reçoit pas à coup sûr l'accès au Files d'un
**deuxième** professeur. Il le reçoit seulement quand ses appartenances aux
groupes sont réécrites — ce que fait l'inscription, pas un professeur qui
publie.

Avec un seul compte de fichiers, l'élève y entre **une fois**, à son
inscription dans sa promotion ; ensuite, chaque fichier qu'on lui partage
dans ce compte se lit aussitôt.

## 2. Le modèle

- **Le Drive du centre** est un compte de fichiers dont personne n'est
  membre, pas même l'admin. Chacun n'y voit que ce qu'on lui partage.
- **Chaque professeur y a son dossier**, à lui seul, qu'il voit dans Files :
  `professeurs/<lui>/LMS/<année>/<Matière>/<Catégorie>/` — `LMS/2026-2027/…`.
  Personne d'autre n'y lit ni n'y écrit, sauf ce qu'il partage.
- **Chaque espace commun y a son dossier**, rendu au groupe de l'espace
  (`maths-mpsi@`, `profs@`) : `communs/<espace>/LMS/<année>/<Catégorie>/`.
- **Le dossier de l'année porte toutes les pièces des publications de
  l'année.** Attacher se fait depuis l'ordinateur ou **depuis Files** ; un
  fichier choisi ailleurs — son Files personnel, une année précédente — **y
  est copié**, sans nouveau téléversement.
- **Publier, c'est partager** chaque fichier en lecture aux promotions visées
  et à la direction. Un fichier attaché à plusieurs publications est lu par
  tous leurs lecteurs réunis.
- **Une pièce programmée** reste non partagée jusqu'à son heure. Le dossier
  `À venir` disparaît.
- **Supprimer une publication** la fait disparaître du LMS. Ses fichiers
  perdent les lecteurs qu'elle leur donnait et restent dans le dossier de
  l'auteur, qui les supprime dans Files s'il le veut. Aucune question pendant
  le geste. **Retirer une pièce** fait de même pour un seul fichier.
- **Un fichier supprimé dans Files** disparaît des publications qui le
  portaient.

## 3. L'entrée dans le Drive du centre

Un élève, un professeur, la direction y entrent **une fois**, par
l'annuaire :

- chaque promotion de l'année et la direction reçoivent, **à la création du
  groupe**, une porte d'entrée dans le Drive du centre — un dossier vide
  partagé en lecture, qui ne se retire jamais ;
- l'élève y entre quand l'inscription le range dans sa promotion ; la
  direction, quand la poussée des rôles la range dans `direction@` ;
- un professeur y entre par le partage de son propre dossier, qui le nomme.

À la mise en service, la poussée repasse une fois sur tous les comptes, pour
que ceux qui existent déjà entrent à leur tour.

**L'administration applicative (`sisadmin`) tient la charpente sans être
membre** : un partage visible sur les trois racines — `professeurs/`,
`communs/`, `entrees/` — lui permet de créer le dossier de chaque professeur
et de chaque espace **au seul nom de son titulaire**, puis de ne plus rien y
voir, et de tenir les portes d'entrée. Un professeur ne crée pas son propre
dossier : Stalwart exige pour cela un droit de partage sur le parent.

**Un quota borne le compte** : quiconque y entre peut y déposer un fichier à
l'aveugle, dans n'importe quel dossier (journal, 25 sept.). Il ne voit pas ce
qu'il a déposé, ne le montre à personne, et le LMS n'affiche que ce qu'il a
lui-même attaché ; le quota borne ce que ce défaut peut coûter en disque.

## 4. Qui voit quoi

| rôle | ce qui change |
| --- | --- |
| `tutor` | son dossier du Drive du centre, à lui seul ; il supprime ses publications, et ses fichiers dans Files |
| `superStaff` | il lit ce qui est publié, par le partage à la direction ; **il retire** une publication, par ce même partage, qui lui donne aussi de renommer son dossier. Les espaces communs et ce qui attend son heure lui restent fermés |
| `admin` | **ne lit ni ne retire plus rien dans le LMS** : il n'est plus membre du compte. Il administre : les catégories, les dossiers de l'année, les incidents |

**L'administration administre, elle ne lit pas** (FOUNDATIONS, décision 8).

## 5. Les départs

Un professeur qui part **perd la connexion, ses données restent** (FOUNDATIONS,
décision 9) : son dossier et ses partages continuent de servir, ses
publications restent lues. Son remplaçant **a son propre dossier** et
n'hérite de rien. Le geste `confier` disparaît.

## 6. Ce qui disparaît

- l'appartenance de l'admin au compte `lms` ;
- le dossier `À venir` ;
- le geste `confier` de l'administration ;
- le dialogue « garder / supprimer les fichiers » (commits `bd35e2b3`,
  `c2b4efa7`), annulé avant la bascule du lot 2 sans avoir été basculé. La
  tolérance d'un fichier déjà absent, introduite par `bd35e2b3`, reste.

Les deux publications en base sont des essais : elles sont supprimées, sans
migration.

## 7. Ce que la mesure a établi

Au lot 1 (journal, 25 sept.) : le partage d'un fichier seul, l'union et le
retrait des lecteurs, la clé du minuteur, le départ, la copie ; la porte
d'entrée posée avant l'inscription ; le compte sans membre, dont
l'administration tient la charpente sans rien voir ; l'auteur présent dans
chaque partage ; la direction qui retire, avec partager et renommer.

## 8. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la mesure | le modèle Drive mesuré, le Drive du centre retenu (fait) |
| 2 — l'entrée | les portes d'entrée des promotions et de la direction, posées avant les appartenances ; `sisadmin` sorti du compte, la charpente tenue par partage ; le quota |
| 3 — la direction retire | le retrait passe à `superStaff` ; l'admin ne lit plus les publications |
| 4 — attacher | téléverser dans le dossier de l'année, choisir dans Files ; dans Files, « Partagés avec moi » parcourable dans les deux modes, fichiers partagés seuls compris (fait) ; les dossiers de professeurs nommés `prenom_nom` (fait) |
| 5 — partager | le partage par fichier, la programmation sans `À venir` |
| 6 — supprimer | publication et pièce, fichiers laissés à l'auteur ; `confier` retiré |
| 7 — recette | un compte de chaque rôle, sur téléphone et sur poste |

## 9. À trancher

Rien. Le quota du compte est de **40 Go** (Sadik, 25 sept.), sur 105 Go
libres du disque ; la veille de Stalwart le signale à 80 %.
