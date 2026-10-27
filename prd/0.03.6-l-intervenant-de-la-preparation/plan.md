# 0.03.6 — L'intervenant de la préparation

Sadik, 27 oct. 2026 :

> Pour les séances de préparation, un autre professeur que celui qui
> assure le cours peut intervenir.

## 1. Ce qui est

- Une règle de l'emploi du temps ne nomme pas son professeur : il se
  déduit de la classe et de la matière, une affectation par couple.
- Une séance porte pourtant un **remplaçant** (`remplacant_id`), prévu pour
  un professeur empêché. Rien ne le pose jamais. Il est lu par la grille de
  l'emploi du temps, *Ma semaine* et la tâche d'appel ; la feuille d'appel,
  elle, n'ouvre la classe qu'à ses professeurs affectés.

## 2. Ce qu'on fait

1. **La règle d'une préparation peut nommer son intervenant** — un
   professeur du centre. Vide : le professeur de la matière, comme avant.
   Le champ ne paraît que pour une préparation.
2. **Ses séances le portent** comme leur remplaçant : posées, ou corrigées
   quand l'intervenant change. Comme le reste du calcul, ce qui a servi ne
   bouge pas.
3. **L'intervenant tient ses séances** : il les voit dans son emploi du
   temps et *Ma semaine*, et en fait l'appel — la feuille s'ouvre au
   remplaçant d'une séance, et à cette séance seule. Le professeur de la
   matière ne les voit plus dans les siennes. Une préparation n'a pas de
   tâche d'appel ni de cahier : cela ne change pas.

## 3. Les lots

| lot | |
| --- | --- |
| 1 | la base (migration additive) ; le calcul ; la modale de la règle ; l'appel |
| 2 | bascule ; recette sur téléphone |
