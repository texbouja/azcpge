# 1ᵉʳ nov. 2026 — Une rencontre de deux heures vide le jeudi de quatre classes

## Ce qui est tombé

La direction a ajouté, dans *Paramètres › Types et natures* (chantier
0.03.10, en ligne le même soir), une nature d'Agenda « rencontre », réglée
sur **« Interrompt les cours »**. Elle y a posé « PRÉSENTATION CONCOURS »,
le jeudi 5 nov., de 18 h à 20 h, pour MPSI1 à MPSI4.

Le jeudi 5 nov. de ces quatre classes s'est **entièrement vidé** : cours,
TIPE et colles de toute la journée. Les emplois du temps, puis les
calendriers des téléphones, l'ont suivi. Vu de l'écran, la direction a cru
l'inverse : la carte de la période n'offrait ni *Intégrer* ni *Publier*, et
« son ajout n'a rien interrompu dans les cours ».

## La chronologie

- 21 h 26 (heure du centre, UTC+0) — la nature « rencontre » est créée,
  *Interrompt les cours*.
- 21 h 29 — la période est posée ; le calcul retire la journée des quatre
  classes.
- Le soir même — Sadik le signale ; le relevé de la base montre zéro séance
  le 5 nov. en MPSI1, seize en MP1.

## Le diagnostic

Le relevé a d'abord été lu contre le message : « rien interrompu ». Le
compte des séances par jour a tranché — MPSI1 n'a plus rien le 5 nov.
La trace de la pose (`periode`, 21 h 29) et les règles du jeudi de MPSI1,
toujours là, ont désigné le calcul : une nature qui *interrompt* reprend la
règle des vacances, des concentrations, des concours blancs — **les jours
entiers** de la période (`occurrencesVoulues`, `joursDe`), quelles que
soient ses heures.

## La cause

Le libellé. « Interrompt les cours » ne disait pas « la journée entière ».
Pour une rencontre de deux heures, le comportement attendu — prendre son
créneau, et lui seul — n'existait pas sans *Intégrer* (« Pose ses séances »).
Un second défaut aurait empêché de réparer en changeant le comportement : la
nature changée laissait ses périodes telles qu'elles avaient été calculées.

## Ce qu'on a fait

- Une nature dont le comportement change **recalcule les classes** de ses
  périodes sur leurs jours.
- Sadik : « Interrompt » garde son sens ; **« Remplace les cours »** est
  ajouté — il écrase les séances et les colles qui croisent les heures de
  la période, dès qu'elle est posée (migration 0165). Le titre de la liste
  dit ce que fait chacun.

## Ce qui reste ouvert

- La réparation : la migration 0165 passée, régler « rencontre » sur
  *Remplace les cours* — le recalcul rend le jeudi, sauf 18 h – 20 h, et les
  colles de ce créneau deviennent à rattraper.
- Une épreuve du comportement neuf sur une période réelle.
