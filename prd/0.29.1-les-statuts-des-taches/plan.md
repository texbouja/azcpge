# 0.29.1 — Les statuts des tâches

Sadik, 7 oct. 2026 : *Mes tâches* doit se comporter comme un gestionnaire
de tâches classique. Une tâche effectuée reste visible, barrée ou dite
« terminée » ; au-delà du visuel, un **statut** par tâche.

Suite de 0.29 (*Mes tâches*). Jusqu'ici, une tâche due ne paraissait qu'à
son moment et quittait la liste une fois faite : la liste ne disait que ce
qui attend.

## Arbitré (Sadik, 7 oct.)

- **Quatre statuts** : **à venir**, **ouverte**, **en retard**,
  **terminée**. Une tâche dont le moment n'est pas venu se montre déjà, en
  retrait, avec son heure : la journée — ou la semaine — se lit d'avance.
- **Les terminées restent, barrées**, à leur place dans le jour ; un bouton
  *Masquer les terminées*, retenu dans le navigateur, les cache d'un clic.

## Les statuts

| | tâche due (appel, cahier, planches, rapports, programme) | tâche personnelle |
| --- | --- | --- |
| **terminée** | ce qu'elle demande est fait : appel fait, entrée écrite, planches complètes, rapports partis, programme publié | cochée |
| **à venir** | son moment n'est pas venu (le début de la séance pour l'appel, la fin pour le cahier, la veille 19 h pour les planches…) | son jour est à venir |
| **en retard** | son échéance est passée (comme aujourd'hui) — et elle quitte la liste sept jours après, comme aujourd'hui | son jour est passé |
| **ouverte** | entre les deux | son jour est aujourd'hui, ou elle n'a pas de jour |

Une tâche due ne se coche toujours pas : elle se fait là où elle se fait
(l'appel dans *Absences*, le cahier au LMS…), et son statut le constate.

## Ce qui change dans le code

- `seancesSansAppel` et `rapportsACompleter` prennent une option
  `avecFaits` : sans elle, ils lisent comme aujourd'hui — **les rappels par
  courrier ne changent pas**.
- `tachesDues` rend chaque tâche avec son statut, faites comprises ; la
  route lit la fenêtre de la vue demandée (le jour, ou toute la semaine),
  plus les sept jours de retard.
- L'écran : une puce de statut par ligne ; terminée, barrée ; à venir, en
  retrait ; le bouton *Faites* devient *Masquer les terminées*, pour les
  deux sortes de tâches.

## Lots

| lot | |
| --- | --- |
| 1 | les lectures et le calcul des statuts, avec leurs tests |
| 2 | l'écran |
| 3 | recette (colleur et professeur de démonstration, par *Voir comme*) |
