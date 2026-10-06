# 0.22.6 — journal

## 6 oct. 2026

**Question** — Sadik : régression, *Relevés de colle* ne montre plus rien ;
il doit montrer, comme *Moyennes*, une grille par matière, un élève par
ligne, une colonne par semaine — la moitié de la classe notée par colonne.

**Contradiction** — rien n'a régressé dans le code du relevé (dernière
retouche le 2 oct.). Relevé : l'écran s'ouvre sur ECS1 (premier par
l'alphabet, sans colloscope) ; pour qui tient le temps, les matières d'une
classe ne venaient **que des notes**. Il n'y a, en base réelle, que six
évaluations (MP* et MP1, mathématiques, semaine du 5 oct.) : MP2 et les MPSI
n'avaient aucune grille, malgré leurs colloscopes et leurs semaines. Les
grilles vues jusqu'au 3 oct. étaient vraisemblablement celles de la classe
DÉMO (45 évaluations), retirée des écrans réels ce jour-là (0.16).

Correction : les matières d'une classe sont celles de son colloscope
(nature *colle*), et celles déjà notées ; l'écran s'ouvre sur la première
classe qui colle.

**Relevé de recette** — par `recette.scolarite@` (`staff`), après la
bascule : toutes les classes qui collent portent leurs six matières (MP*,
MP1, MP2, MPSI1 à 4) ; l'écran s'ouvre sur MP*, une grille d'élèves sur les
semaines S1 à S5, cases vides en attente de notes. ECS1 et ECS2, sans
colloscope, restent sans matière. Mot de passe et sessions détruits,
recomptés.
