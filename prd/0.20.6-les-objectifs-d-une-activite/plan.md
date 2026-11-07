# 0.20.6 — Les objectifs d'une activité

Sadik, 2 nov. 2026 : « Dans Activités du LMS, la carte d'une activité est
trop sommaire et ne reflète pas son importance. Les modales
d'ajout/modification ajoutent une zone de texte full markdown sous le titre
Objectif. Le texte apparaît dans le corps de la carte. La carte a une barre
avec le titre, les autres infos sont dans son corps au-dessus des
objectifs. »

## 1. Ce qui change

| | |
| --- | --- |
| la modale d'une activité | un champ **Objectifs**, en Markdown, avec la barre de l'éditeur |
| la carte d'une activité | une **barre** : le nom (le lien), le crayon ; un **corps** : nature, matière, classes, période, élèves, animateurs, puis les objectifs rendus |
| l'élève | la même carte : barre, période, objectifs |
| *Groupes* (SIS) | rien : une cohorte officielle n'envoie pas ce qu'elle ne montre pas |

## 2. La donnée

`cohortes.objectifs` — `text NOT NULL DEFAULT ''` : le Markdown tel que
l'auteur l'a écrit, rien d'autre (AGENTS.md, *Données et présentation*).
Comme les droits et la matière : **absent du corps, il ne change pas** —
*Groupes* ne l'envoie pas et ne l'efface donc pas. 20 000 caractères au plus.

Migration **0168**, additive, passée **avant** la bascule qui la lit.

## 3. Les lots

1. **La colonne, lue et écrite** — migration 0168, schéma, `lireLaCohorte`,
   `cohortesDeLAnnee`, `ecrireLaCohorte` ; la barre de l'élève
   (`/api/lms/cours`) la porte.
2. **La modale** — le champ Objectifs, en mode professeur.
3. **La carte** — barre et corps, au bureau et au téléphone.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« le rendu des objectifs, à la première activité qui en porte ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
