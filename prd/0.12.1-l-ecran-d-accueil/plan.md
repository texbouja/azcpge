# 0.12.1 — L'écran d'accueil

Sadik, 7 oct. 2026 : laisser chacun choisir son écran d'accueil dans les
Paramètres, parmi cinq ; un défaut par rôle.

Suite de 0.12 (*la fiche pour tous*), qui faisait de *Ma fiche* la porte du
socle pour tous. Le choix existait depuis le 4 oct. (sans chantier) : un
module, puis n'importe lequel de ses écrans ; rien de choisi, *Ma fiche*.

## Arbitré (Sadik, 7 oct.)

**Les écrans d'accueil** : *Ma semaine*, *Mes tâches*, *Publications*,
*Mes classes*, *Ma fiche* — ceux que la personne peut ouvrir.

**Par défaut** :

| rôle | accueil |
| --- | --- |
| administration (`sisadmin@`) | *Élèves* |
| scolarité (`staff`, `superStaff`) | *Mes classes* |
| professeurs et colleurs (`tutor`) | *Mes tâches* |
| élèves | *Publications* |

Le rôle le plus haut décide. *Élèves* ne se propose qu'à l'administration,
dont c'est l'accueil.

## Ce qui change

- **La porte du socle devient `/accueil`** : rien de choisi, elle lit la
  session et mène à l'écran du rôle. Une page de passage — elle ne se
  retient pas comme dernier écran.
- **Le choix suit le rôle** : choisir l'écran de son rôle n'enregistre rien,
  pour qu'un changement de rôle change l'accueil.
- **Bascule** : un choix d'avant, hors des cinq (le courrier, *Mes
  colles*…), s'efface de lui-même — la porte du rôle le remplace.
- *Publications* mène au LMS (`/lms`), qui ouvre la première entrée de sa
  barre : le premier cours, ou les publications de la direction.

## Lots

| lot | |
| --- | --- |
| 1 | la liste, les défauts, la porte |
