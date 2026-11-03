# 0.20.8 — L'arbre de la direction

**À discuter — rien n'est implémenté.**

Sadik, 3 nov. 2026 : « La Direction voit maintenant des dizaines de dossiers
dans *Partagés avec moi*, dont beaucoup avec le même nom (Colles par
exemple). Impossible de savoir le contenu de ces dossiers sans y entrer.
[…] Le compte de partage `lms` rend mal l'organisation des dossiers qu'il
partage. »

## 1. Ce qui se passe

Relevé du 3 nov. (lecture seule, au nom des tâches) : 752 nœuds dans
`lms`, **382 partagés avec la direction, qui lui font 67 racines** — 58
venues de `professeurs/…`, 5 TIPE d'élèves, la porte `entrees/direction`,
`Programmes`, `Témoignages`, `Sujets de concours`.

Le Drive est rangé — `professeurs/<prof>/<matière>/<catégorie>/<publication>`,
`professeurs/<prof>/Colles`, `eleves/<élève>/TIPE` —, mais la direction
n'en reçoit que les feuilles : chaque publication, chaque *Colles*, chaque
TIPE se partage seul. Un nœud dont le dossier parent ne m'est pas partagé
est une racine chez moi : onze *Colles* côte à côte, sans dire de qui.

## 2. Ce que la direction verrait

```
Partagés avec moi
├── professeurs
│   ├── boujaida_sadik
│   │   ├── Colles
│   │   └── Maths
│   │       ├── Cours ─ Réduction des endomorphismes, Livret d'été…
│   │       └── Devoirs surveillés ─ DS 2 - Maths…
│   └── taibi_mimoun …
├── eleves
│   └── <élève> ─ TIPE
├── Programmes
├── Sujets de concours
└── Témoignages
```

**Le moyen** : la direction reçoit la lecture des dossiers qui mènent à ce
qu'on lui partage déjà — le professeur, la matière, la catégorie, et la
tête `professeurs` (de même `eleves`). Elle ne voit rien de plus : chaque
nœud de ces dossiers porte son propre partage, qui ne s'hérite pas.
Éprouvé sur le relevé : partager la tête `professeurs` **n'exposerait
aucun nœud** (0 dossier, 0 fichier) ; une publication fermée à la
direction (0.20.7), un brouillon, un espace entre professeurs restent
invisibles.

## 3. Comment il se tient

- **Un calcul, pas des retouches** : l'arbre de la direction se déduit de
  ce qui lui est ouvert — les publications ouvertes (la base), les *Colles*
  des professeurs, les TIPE — ; les dossiers sur le chemin reçoivent sa
  lecture, ceux qui ne mènent plus à rien la perdent.
- **Quand** : à chaque partage qui change (publier, retirer, fermer à la
  direction), et dans la tâche de la nuit, qui rattrape.
- **La première fois** : la même tâche, lancée une fois, sur les 382 nœuds.

## 4. Les questions

1. **Les noms des dossiers de professeurs** sont des identifiants
   (`boujaida_sadik`). Les renommer en « BOUJAIDA Sadik » touche le Drive
   de chacun : ici, ou plus tard ?
2. **La porte `entrees/direction`** est un artefact technique (0.21 : elle
   se pose avant les appartenances au groupe, et ne se retire jamais) ;
   vide, elle paraît comme un dossier « direction ». La taire dans
   *Partagés avec moi*, ou la laisser ?
3. **La racine de *Mes fichiers*** montre aussi tous les dossiers partagés
   (l'apport amont #1181) : la soixantaine d'aujourd'hui y est déjà. Avec
   l'arbre, il en resterait cinq. Les y garder, ou ne les montrer que sous
   *Partagés avec moi* ?
