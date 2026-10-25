# 0.11.1 — L'écran retient son état

Sadik, 25 oct. 2026 :

> Un écran doit retenir son état lors de la navigation (précédent / suivant
> du navigateur).

## 1. Ce qui est

Chaque écran garde en lui-même ce qu'on y a choisi : l'onglet ou la vue, la
classe, la semaine, le trimestre, les filtres, la recherche. Quitter l'écran
l'oublie. *Précédent* ramène l'écran, mais dans son état de départ : la
semaine en cours, la première classe, aucun filtre.

Quelques écrans retiennent un choix d'une visite à l'autre dans le
navigateur (les classes cochées de *Mes classes*, la grille de
coefficients) ; ce n'est pas la même chose, et ça reste.

## 2. Ce qu'on fait

**Ce qu'on regarde s'écrit dans l'adresse de l'écran.** Choisir MP2, la vue
*Par élève* et la semaine du 2 nov. donne une adresse qui le dit. *Précédent*
et *Suivant* rouvrent l'écran tel qu'on l'a laissé ; recharger la page aussi,
et un lien copié ouvre la même vue chez un collègue (s'il en a le droit).

Ce qui s'y écrit : l'onglet ou la vue, la classe, le niveau, la semaine ou
la période, le trimestre, la matière, les filtres, la recherche.
Ce qui ne s'y écrit pas : une fenêtre ouverte, un formulaire en cours de
saisie, la position dans la page.

Un choix **remplace** l'adresse au lieu d'en ajouter une : *Précédent*
ramène à l'écran d'avant, pas au filtre d'avant.

Tous les écrans du SIS et du LMS qui ont un tel choix. Les écrans repris de
Bulwark (courrier, calendrier, contacts, fichiers) ne changent pas.

## 3. À trancher

1. **Un choix remplace l'adresse, ou s'y ajoute ?** *Recommandé* : il la
   remplace — sinon chaque filtre, chaque semaine feuilletée devient un pas
   de *Précédent*, et revenir à l'écran d'avant demande dix clics.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | le mécanisme commun ; *Colloscope*, *Simulations*, *Mes classes*, *Emploi du temps* |
| 2 | les autres écrans du SIS |
| 3 | les écrans du LMS |
| 4 | bascule ; recette sur téléphone |
