# 0.22.5 — L'écran de travail

Sadik, 6 oct. 2026 : dans *Mes colles* du colleur, les modales *Planche* et
*Évaluer* ne sont pas pratiques ; leur contenu a besoin de toute la place.
Leur donner toute la zone à droite de la barre du LMS, avec un retour à
*Mes colles*. Les boutons *Planche* et *Évaluer* ne disent pas leur
importance. « Sans rien imposer » : la forme est proposée ici.

## Ce qui change

**Un écran, pas une modale.** Ouvrir *Planche* ou *Évaluer* remplace la
liste dans la zone de contenu du LMS — la barre latérale reste. Une barre
d'en-tête :

| gauche | milieu | droite |
| --- | --- | --- |
| ← *Mes colles* (flèche seule au téléphone) | la colle : classe · matière · groupe · jour | *Planche* \| *Évaluer*, pour passer de l'une à l'autre sans repasser par la liste |

Chaque geste de la barre passe par l'écran ouvert, qui **enregistre
d'abord** — comme le faisait *Fermer*. Le *Fermer* du pied disparaît : le
retour est en tête. Revenir relit la liste.

**L'évaluation, au large** (≥ 1280 px) : deux colonnes — l'énoncé à gauche,
tenu à l'écran pendant qu'on note ; à droite la colle, la note, le fil. Plus
étroit : une colonne, l'ordre d'aujourd'hui, largeur de lecture.

**Les gestes de la liste** deviennent de vrais boutons, assez grands pour le
doigt, chacun avec **sa donnée** :

- *Planche* `2/3` — planches rédigées sur le nombre d'élèves ;
- *Évaluer* `1/3` — élèves évalués ; ✓ une fois la colle close.

**Celui qui vient est plein** : *Planche* avant le jour de la colle,
*Évaluer* à partir de ce jour et jusqu'à la clôture ; ensuite, les deux
discrets. Au téléphone, ils passent sous la colle, côte à côte.

Les comptes viennent de l'API (`collesDuColleur` : planches, évaluations,
clôture, par créneau et semaine).

## Ce qu'on ne fait pas

- Le retour du navigateur (ou le geste « retour » du téléphone) ne ferme pas
  l'écran de travail : il quitterait la page sans attendre l'enregistrement.
  À reprendre si Sadik le souhaite, avec un enregistrement au départ.

## Lots

| lot | |
| --- | --- |
| 1 | où en est chaque colle (API) |
| 2 | l'écran de travail, la barre, les gestes de la liste |
| 3 | recette par *Voir comme* (colleur de démonstration) |
