# 0.22.14 — Le rapport sur une page

Sadik, 6 nov. 2026, sur un rapport annoté : « Les espaces verticaux sont en
général trop généreux et empêchent parfois le rapport de tenir sur une
page. […] C'est l'énoncé qui est susceptible d'occuper la plus grande
partie. » Ses annotations : économiser les espaces ; trop d'espace entre le
filet et le nom ; l'année sous le filet ; la pastille de matière trop
large, le filet sous elle dispensable ; le cadre *Informations*, de l'espace
gâché, récupérable pour l'énoncé.

## Ce qui change

| | avant | après |
| --- | --- | --- |
| en-tête | logos, centre, titre et année, filet | logos plus bas, le centre et le titre, filet ; l'année passe dessous |
| l'élève | son nom sur une ligne, la matière en pastille sur la suivante, un second filet | une ligne : le nom, la matière, la note |
| la colle | un cadre *Informations* (colleur, créneau, salle, groupe) | une ligne de données sous le nom : colleur · créneau · salle · groupe, l'année à droite ; le programme, s'il y en a un, dessous |
| l'énoncé | titres, paragraphes, formules aux écarts ordinaires | les mêmes, resserrés |
| l'évaluation | rubriques en cases hautes ; *Observations* loin de son texte | cases basses ; l'intitulé touche son texte |

**L'évaluation ne se coupe plus** : quand l'énoncé est long, elle passe
entière à la page suivante, plutôt que de laisser ses observations seules
en haut d'une page.

Les autres documents du centre (bulletin, planches) ne changent pas : le
resserrement est une option du style commun, que seul le rapport prend.

## État — livré le 6 nov. 2026

Livré tel que prévu. Éprouvé sur un rapport semblable à celui de Sadik
(sans les logos, absents hors de la machine) : l'énoncé commence à 40 mm du
haut de la page au lieu de 106 mm — 66 mm rendus à l'énoncé, soit près
d'un quart de page. Éprouvés aussi : un absent avec
programme, sans énoncé ; un énoncé de deux pages.

## Lot 2 — la page A4 incluse (6 nov.)

Sadik : des colleurs (Rachid Sehli) déposent leurs planches en PDF A4 et les
incluent page par page. Dans le rapport, une telle page partait à la page
suivante, laissant la première presque vide.

La cause est une régression de 0.22.13 : une page recadrée gardait sa
taille naturelle, et une page A4 presque pleine se recadre à peine
(son en-tête et son pied de page comptent comme de l'encre) — près de
290 mm de haut, qui ne tiennent jamais sous l'en-tête. Avant le recadrage,
une page incluse était ramenée à 150 mm.

**Une page incluse dans le rapport tient en 170 mm de haut**, réduite s'il
le faut ; un exercice court, recadré, garde sa taille. Éprouvé sur une
planche réelle de Rachid Sehli (534 × 821 pt une fois recadrée) : le
rapport tient sur une page, l'évaluation comprise. 170 plutôt que 150 :
la page reste lisible, et la marge de 15 mm qui reste suffit à des
observations de quelques lignes ; au-delà, l'évaluation passe entière à
la page suivante (lot 1).

## Lot 3 — l'air des logos (6 nov.)

Sadik : « dans les PDF générés, les logos doivent être plus aérés
verticalement, sans trop nuire à la compactification. » Dans le rapport,
les logos passent à 10 mm (9 auparavant) et gardent 4 mm d'air avant le
nom du centre (1,5) ; dans les autres documents, 4,5 mm (3) ; sur les
planches, 3 mm (2). Le rapport cède ainsi 3,5 mm, l'énoncé commence vers
54 mm du haut.

## Lot 4 — les règles de la mise en forme (6 nov.)

Sadik : « La compactification a été exagérée sur certains aspects. Par
exemple l'espace de séparation vertical d'un titre. On ne doit pas
complètement sacrifier les règles de base de la mise en forme. »

Les écarts de l'énoncé reviennent vers ceux d'une mise en page ordinaire,
en restant plus serrés que les valeurs de Typst :

| | lot 1 | lot 4 | Typst |
| --- | --- | --- | --- |
| entre deux paragraphes | 0,7 em | 0,9 em | 1,2 em |
| au-dessus d'un titre | 0,9 em | 1,4 em | 1,4 em |
| au-dessous d'un titre | 0,45 em | 0,65 em | 0,75 em |
| taille d'un titre | 10 pt | 10,5 pt | — |
| autour d'une formule en bloc | 0,55 em | 0,8 em | 1,2 em |
| entre deux éléments d'une liste | 0,55 em | 0,65 em | — |

Un titre est de nouveau plus loin de ce qui le précède que de ce qui le
suit : il appartient au texte qu'il annonce.

L'air rendu se prend en partie sur la page A4 incluse (lot 2), ramenée de
170 à 160 mm : éprouvé sur la planche de Rachid Sehli, seule ou précédée
d'un titre et d'une question de cours, avec six rubriques — une page dans
les deux cas ; à 170 mm, le second passait à deux.

## Lot 5 — la classe de l'élève (6 nov.)

Sadik : « La classe de l'élève n'est pas non plus reportée dans le rapport
PDF. » Elle ne paraissait qu'au pied de page, en petit. Elle suit désormais
le nom de l'élève, en gris, avant la matière — comme sur la carte du
rapport à l'écran : « Omar ELAANNOUNI MP* ».
