# Journal — 0.22.13

## 4 nov. 2026

**Question** (Sadik) : quand un prof attache un PDF multipage à une colle
et publie après évaluation, l'élève reçoit-il la page du lien ou tout le
PDF ? — Le courrier : la page ; la fiche et Stalwart : le PDF entier.
Réponse : on retire les partages ; l'élève ne voit que l'énoncé reçu, quel
que soit l'écran.

**Chemin écarté** : déposer à chaque élève un extrait dans le Drive,
partagé à lui seul. Il aurait fallu un fichier par élève et par colle, à
tenir à jour si le colleur corrige sa planche après la publication ; la
route du socle compose l'extrait à la lecture, d'après la planche telle
qu'elle est.

**Relevé avant retrait** : 126 dépôts ; 7 fichiers partagés à des élèves,
11 partages, tous sur la semaine du 2 nov. — dont deux PDF de colle
partagés chacun à trois élèves.

**Chemin écarté** : un extrait déposé par élève dans le Drive, partagé à
lui seul (à la place de la route du socle). Lot 4 garde l'idée de ne pas
recomposer — en base (`colles_extraits`), pas dans le Drive : rien à
partager, rien à défaire.

**Contradiction** (Typst 0.15.1) : `image("x.pdf")` posé par `place()` sur
une page plus petite que lui sort blanc (PNG et PDF). Il faut une `box` à
la taille de la page d'origine, l'image à `width: 100%, height: 100%`.

**Contradiction** : `sharp().trim()` rend `trimOffsetLeft/Top` **négatifs**.

**Contradiction** (Sadik : « la direction voit toujours les fichiers
entiers ») : sur les deux dernières semaines, 66 citations sans page contre
11 avec ; les 52 PDF cités entiers ont tous une page. La règle « page citée
seule » ne les recadrait pas → lot 5 : toute page d'énoncé, jusqu'à 12.

**Contradiction** : `lib/__tests__/jmap-filenode-client.test.ts` échouait
depuis 0.42 lot 3 (lecture de l'état FileNode par une requête à part) ;
corrigé à part (`cd0e355b8`).
