# 0.20.8 — L'arbre de la direction

**Tranché le 3 nov. ; le moyen a changé à l'examen (§ 3).**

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

**Le moyen** : le socle nomme à *Files* les dossiers qui mènent à ce que
la personne lit déjà (`/api/fichiers/chemins`), et *Files* les montre en
dossiers qu'on traverse, sans droit d'y écrire ni d'y partager. **Aucun
partage ne change dans Stalwart.** Le socle vérifie par les droits de la
personne ce qu'elle lit, et n'emprunte le compte des tâches que pour les noms
au-dessus. L'arbre vaut pour tous : un élève y retrouve aussi le chemin de ce
qu'on lui partage.

Relevé du 3 nov., par simulation : 386 nœuds lisibles par la direction,
69 racines avant, **5 après** — `Programmes`, `Témoignages`,
`Sujets de concours`, `professeurs`, `eleves`.

## 3. Ce qui a été écarté

**Donner à la direction la lecture des dossiers parents** — le premier
moyen de ce plan. Un nœud sans partage propre hérite de celui de son
parent : tout ce qu'un professeur déposerait ensuite à la main dans son
dossier ou sa matière serait lu par la direction, jusqu'au prochain
recalcul, ce que 0.20.7 a précisément voulu lui fermer.

## 4. Les questions

Réponses de Sadik, 3 nov. :

1. **Les noms** : des espaces dans un nom logique, oui ; pas dans un nom
   qui sert aux chemins et aux adresses. Les noms des dossiers font les
   adresses de *Files* (`/files/_partages/professeurs/boujaida_sadik/…`) :
   ils restent tels quels.
2. **La porte** : tue.
3. **La racine de *Mes fichiers*** : les dossiers partagés y restent, dans
   sa rubrique *Partagés avec moi* — cinq au lieu de soixante.

Les questions posées :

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
