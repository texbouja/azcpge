# 0.90.3 — Le fil de la carte TIPE

L'élève et son encadrant n'avaient, dans *Suivi des élèves*, aucun moyen
de s'écrire (Sadik, 28 oct. 2026). **Chaque carte porte désormais un fil**,
sous *Pièces* : l'élève et son encadrant y écrivent, dans les deux sens.

## 1. Le fil

C'est un **fil** de 0.23, de la forme du fil d'une colle (0.22.2) : une
nature `tipe`, l'objet est l'année, le fil est celui de l'élève. Il
s'ouvre au premier message et suit la carte, pas l'encadrant : un élève
qui change d'encadrant garde son fil, que le nouveau lit.

| qui | lit | écrit | masque |
| --- | --- | --- | --- |
| l'élève | son fil | oui | ses messages |
| son encadrant | le fil de ses élèves | oui | tout message |
| la direction | rien : le fil est privé (Sadik, 28 oct.) | | |
| un professeur demandé | rien, comme les pièces | | |

**Les avis** : le message va à l'autre — l'élève à son encadrant,
l'encadrant à l'élève — à la cadence des fils (un par heure et par fil),
avec les mentions et les réponses de 0.23.1.

**La carte repliée** montre le nombre de messages, à côté de celui des
pièces.

## 2. Mon TIPE

L'élève n'a qu'une carte : *Suivi des élèves*, qui la présente parmi
d'autres, ne lui convient pas (Sadik, 28 oct.). Il a **son écran, *Mon
TIPE*** — sa carte à plat : encadrant, titre, échéances, pièces, et **le
fil en bas de page**. Les routes du suivi s'ouvrent par l'un ou l'autre
écran ; l'avis d'un message ou d'une réponse mène l'élève à *Mon TIPE*.
*Suivi des élèves* reste à la direction et aux encadrants.

## 3. Les lots

1. **La base** — `tipe` parmi les natures de fil. Additive, passée avant
   la bascule.
2. **La route et l'écran** — `/api/sis/tipe/fil?eleve=` ; le fil sous
   *Pièces* ; le compte sur la carte ; vérifié sur un téléphone.
3. **Mon TIPE** — l'écran de l'élève et ses droits (`mon_tipe`,
   additive, avant la bascule) ; vérifié sur un téléphone.
4. **En ligne** — bascule ; recette ; puis l'élève quitte *Suivi des
   élèves* (ses lignes `tipe_suivi` retirées, après la bascule).

## 4. En ligne

28 oct. 2026 : 0153, 0154 et 0155 passées ; *Mon TIPE* vu au téléphone ;
le fil privé à l'élève et à son encadrant.
