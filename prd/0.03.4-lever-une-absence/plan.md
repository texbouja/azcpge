# 0.03.4 — Lever une absence

Sadik, 25 oct. 2026 :

> L'écran SIS/Absence chez Administration et Direction manque de
> fonctionnalités :
> - aucun moyen de retirer une absence, alors que le système prévoit un
>   mécanisme de réclamation pour les élèves. Des erreurs peuvent se
>   produire le jour de la saisie ;
> - le récapitulatif ne donne que le nombre de séances ; si on veut
>   résilier une absence, on doit pouvoir accéder aux détails.

## 1. Ce qui est

- Une absence se **justifie** dans le délai du règlement ; passé le délai,
  elle compte comme non justifiée et quitte la pile (0.03.1).
- Rien ne l'**annule** : une absence saisie par erreur reste, sauf si le
  professeur refait l'appel. La réclamation d'un élève (0.23) n'aboutit qu'à
  une réponse écrite.
- Le **récapitulatif** donne, par élève, trois nombres : justifiées, non
  justifiées, à justifier ; rien ne mène aux absences elles-mêmes.

## 2. Ce qu'on fait

**Lever une absence** — qui justifie (la direction, l'administration) :
l'élève redevient présent à la séance, comme si l'appel avait été corrigé.
Le geste vaut à tout moment, délai passé compris : il corrige une erreur,
il ne justifie pas. Il demande confirmation (0.02.9) et se trace au
*Journal*.

**Le détail d'un élève** : dans le récapitulatif, toucher un élève déplie
ses absences de la période — jour, matière, heures, état, motif. Chacune
porte *Lever* ; celle qui est encore dans le délai, *Justifier*.

**Depuis une réclamation** : le lien vers l'absence ouvre l'écran
*Absences* sur l'élève.

## 3. À trancher

1. **Justifier une absence après le délai** (un certificat remis en
   retard, révélé par une réclamation) ? *Recommandé* : non — le délai est
   une règle du centre (0.03.1) ; l'allonger le temps de traiter le cas
   suffit, et une erreur de saisie se lève.

## 4. Les lots

| lot | |
| --- | --- |
| 1 | lever une absence (la route) ; le détail d'un élève ; le lien de la réclamation |
| 2 | bascule ; recette sur téléphone |
