# 0.33 — Les simulations

Sadik, 9 oct. 2026 : l'onglet *Simulation* du Colloscope n'était pas
abouti. Les simulations de l'oral se tiennent comme les colles — des
créneaux de professeurs connus —, mais le groupe se réduit à un élève, et
**qui passe se décide semaine par semaine**, par le superstaff.

## Arbitré (Sadik, 9 oct.)

1. **Un calendrier par niveau** (MP, MPSI…) : un créneau reçoit un élève de
   n'importe quelle classe du niveau.
2. **Une simulation dure une heure**, comme une colle.
3. **Le programme d'une semaine se décide au plus tard le samedi 14 h de
   la semaine précédente** — une échéance, pas un gel : la tâche du
   superstaff passe en retard, un remplacement de dernière minute reste
   possible, et les intéressés voient le changement.
4. **Le rapport est celui d'une colle** : même grille, mêmes observations,
   mêmes écrans ; rien n'entre ni dans les moyennes ni au bulletin.

Et (Sadik) : les simulations n'entrent pas dans l'Agenda du centre ; elles
paraissent dans l'Emploi du temps, *Ma semaine* et *Mes tâches*, pour les
professeurs et pour les élèves ; les professeurs gagnent *Mes simulations*
dans la section *Colles* du LMS.

## La forme

**Le calendrier vit dans le Colloscope, onglet *Simulation*** : le niveau
choisi en tête, puis deux sections.

- ***Créneaux des enseignants*** : une carte par professeur, éditable — sa
  matière, ses créneaux (jour, heure, salle). Ajouter un professeur,
  retirer une carte.
- ***Programme*** : semaine par semaine (← →), chaque créneau de la
  semaine et l'élève qui le passe, choisi parmi les élèves du niveau. La
  semaine affiche son échéance (samedi 14 h de la semaine d'avant).

**Le modèle reprend celui des colles**, pour que tout ce qui suit la colle
— planches, dépôt, évaluation, rapports, écrans de la direction et de
l'élève — suive la simulation sans rien dupliquer :

- le colloscope des simulations est **d'un niveau**, non d'une classe
  (`colloscopes.niveau`, `classe_id` vide) ; une carte est une ligne, ses
  créneaux sont des créneaux de colle (`colles_creneaux`) ;
- le programme : `simulations_semaines` — un créneau, une semaine, un
  élève ;
- **chaque élève a son groupe de simulation**, une cohorte à lui seul dans
  la série *Simulations <niveau>* : la séance (`type = simulation`) le
  désigne, et elle paraît d'elle-même dans l'Emploi du temps et *Ma
  semaine* de l'élève et du professeur, comme une colle ;
- la séance se pose, se déplace ou se retire **au moment du choix** ; une
  séance dont l'appel est fait ne change plus.

**Mes tâches** : le superstaff a *Programme des simulations* (échéance
samedi 14 h, terminé quand chaque créneau de la semaine suivante a son
élève) ; le professeur et l'élève voient leur simulation, à venir puis
terminée ; les planches et les rapports du professeur suivent comme pour
une colle.

**Le LMS** : *Mes simulations*, section *Colles*, au professeur qui en
tient — l'écran de *Mes colles*, réduit aux simulations ; *Mes colles* ne
montre plus que les colles.

**Ce qui ne compte pas la simulation** : le *Relevé des colles*, les
moyennes, le bulletin, l'Agenda du centre.

## Lots

| lot | |
| --- | --- |
| 1 | le modèle : le colloscope d'un niveau, le programme |
| 2 | le calendrier : les cartes, le programme semaine par semaine, ses séances, le groupe de chaque élève |
| 3 | *Mes tâches* : le superstaff, le professeur, l'élève |
| 4 | *Mes simulations* au LMS ; *Mes colles* du colleur sans les simulations |
| 5 | ce qui ne compte pas la simulation : le relevé des colles |
| 6 | la démonstration : un calendrier « DÉMO », que *Voir comme* montre au professeur et à l'élève |
