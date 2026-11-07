# 0.03.9 — La colle dans l'emploi du temps

Sadik, 1ᵉʳ nov. 2026 :

> « Avec la nouvelle possibilité d'éditer une séance pour une période donnée
> dans Emploi du temps, il serait très pratique de le faire aussi pour les
> colles (et les autres types d'événements qui viennent d'ailleurs). Dans
> l'état actuel les séances de colle ne sont éditables que dans Colloscope.
> […] Pour l'instant si je veux affecter un créneau affecté aux colles à une
> autre activité, il faut agir dans plusieurs écrans. C'est Emploi du temps
> qui centralise tout le temps. »

## 1. Par où passe la modification

La séance de colle n'est pas la source : le colloscope l'est, et
l'intégration (`integrerLeColloscope`) réécrit chaque séance qu'il demande.
Une séance corrigée à même la base reviendrait à la prochaine intégration,
et *Colloscope* ne la verrait pas.

Le colloscope sait déjà dire « cette semaine, autrement » : la
**reprogrammation** (0.03.3, lot C3, `colles_reprogrammations`) — jour,
heure, salle, colleur, ou *Pas de colle* —, que *Colloscope*, *Mes colles*,
les évaluations et les avis suivent. L'emploi du temps l'écrit, **une par
semaine de la période**, puis intègre une fois.

## 2. La fenêtre de la colle

Dans *Emploi du temps*, qui écrit le temps ouvre une colle comme une séance
de règle :

- jour, heure, salle, colleur — ceux de la séance pour départ ;
- *Pas de colle* ;
- *Pour une période seulement* : du … au … — par défaut, sa semaine ;
- *Rétablir* : la période revient au colloscope.

Une semaine passée, ou dont la colle a servi (appel, évaluation, planche),
ne change pas : le bilan la nomme. Les colleurs et le groupe touchés sont
prévenus d'**un seul avis** pour la période, si le colloscope est publié.

## 3. Une autre activité à la place

*Remplacer* : *Pas de colle* sur la période, puis la fenêtre de la règle
s'ouvre, remplie — la classe, le jour, l'heure, la période.

## 4. Les autres natures

- **Simulations** : programmées semaine par semaine dans leur écran ; leur
  séance est déjà une décision d'une semaine. À voir avec Sadik.
- **Périodes** (DS, vacances, conseils) : l'Agenda les tient.

## Lots

1. Reprogrammer une colle sur une période — la bibliothèque, l'onglet
   *Semaine* du colloscope y passe.
2. La route de l'emploi du temps.
3. La fenêtre de la colle dans *Emploi du temps*, et *Remplacer* — un
   seul lot : *Remplacer* est un bouton de la fenêtre.
4. L'épreuve, au bureau et au téléphone.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« un geste réel, éprouvé par Sadik — il prévient colleurs et élèves ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
