# 0.13.7 — La note sur 20 fixée à la main

Sadik, 28 nov. 2026 : « Parfois il y a quelques notes trop basses ou au
contraire trop hautes par rapport aux autres notes. J'aimerai avoir la
possibilité de fixer des notes harmonisées pour ces exceptions, la formule
d'harmonisation ne s'appliquant ensuite qu'aux notes qui n'en font pas
partie. Le plus simple je pense serait d'activer le champ de la note
harmonisée et d'y attacher un marqueur "user defined" (un indicateur visuel
serait un plus). »

## Ce qui était

La note sur 20 se déduisait toujours de la note brute (0.13.6) : par
l'harmonisation, entre les extrêmes de l'épreuve entière, ou par le barème.
Une copie isolée très basse ou très haute fixait à elle seule une borne de
l'harmonisation, et écrasait l'échelle des autres.

## Ce qu'on fait

- **Une colonne sur la copie** : `notes.sur20_fixee` (migration 0200,
  additive). Vide, la note sur 20 se calcule ; posée, elle vaut telle quelle.
- **La règle commune** (`notesSur20`) garde les notes fixées et calcule les
  autres sur les seules copies libres : leurs extrêmes, leur barème. Toutes
  fixées, il n'y a rien à harmoniser et rien n'est faux.
- **Le rang** suit la note sur 20 quand elle se calcule
  (`rangsDeLEpreuve`) : une note fixée peut changer l'ordre.
- **La grille** : la case /20 montre le calcul (en clair, dans la case) ;
  y écrire fixe la note, la vider la rend au calcul. Une note fixée se lit
  en ambre, avec une épingle ; l'en-tête compte les fixées. Une copie
  absente ou vide n'a pas de case.
- **La feuille en lecture** porte la même épingle.
- **Une épreuve rendue** : fixer, changer ou vider une note fixée déplace
  la note de l'élève — motif exigé, comme toute correction.
- **L'import** ne lit jamais la note sur 20 (0.13.6) : un fichier laisse
  les notes fixées telles qu'elles sont. Une copie déclarée absente perd la
  sienne.

## Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **la note fixée** | la colonne, la règle, la grille, la feuille, les relevés |
| 2 — **recette** | au bureau et au téléphone : fixer une copie extrême, voir les autres se redistribuer, vider |
