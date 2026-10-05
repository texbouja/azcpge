# 0.22.4 — Les demi-feuilles

Sadik, 5 oct. 2026 : le document des planches d'un groupe (0.22, lot 7.3 —
A4 paysage, deux colonnes, une par élève) **se coupe en deux** pour remettre
chaque moitié à son élève. Un titre et un pied qui courent sur toute la
largeur n'y ont pas leur place. Chaque planche garde son en-tête, avec, au
dessus, une ligne qui nomme le centre.

## Ce qui change

| avant | désormais |
| --- | --- |
| `feuille` paysage : bandeau du centre et titre en tête, pied courant | `demi-feuilles` : ni bandeau, ni titre, ni pied |
| une ligne de champs commune (classe, matière, colleur, créneau, salle, groupe, programme) | rien de commun : chaque colonne se suffit |
| marges 16 mm, gouttière 10 mm : la coupe au milieu laisse 16 et 5 mm | marges 10 mm, gouttière 20 mm : chaque moitié garde 10 mm de chaque côté |
| — | deux repères de coupe, en haut et en bas, au milieu |
| en-tête de colonne : l'élève, la ligne de la colle, le filet bordeaux | **la ligne du centre** (nom, ville ; l'année à droite), puis le même en-tête |

Le nom et la ville du centre deviennent des constantes du paquet
(`nom-du-centre`, `ville-du-centre`) : `feuille` les prend par défaut, la
demi-feuille les montre — un seul endroit pour les écrire.

## Ce qu'on ne fait pas

- **Le groupe et le programme** n'étaient que dans la ligne commune ; ils
  ne sont plus sur le document. À trancher par Sadik : les remettre dans
  la ligne de la colle de chaque colonne, ou non.
- La planche seule (`sourceDeLaPlanche`, portrait) ne change pas.

## Amendement — 5 oct. 2026

- Le groupe dans la ligne de chaque demi-feuille ; le programme, non.
- **L'énoncé de la modale *Évaluer***, SVG de largeur fixe : un zoom par
  crans (100 à 300 %) à droite de la barre de titre de la carte — le
  pourcentage ramène à la largeur ; agrandi, il se parcourt dans la carte
  (hauteur bornée à 70 % de l'écran), au doigt par le défilement, à la
  souris en le faisant glisser. Sur petit écran, la carte n'ajoute pas de
  marge à celle que l'énoncé porte.
