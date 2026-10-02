# 0.22.1 — Le relevé des colles

Sadik, 2 oct. 2026 : l'écran *Colles* du SIS (0.22, lot 9) ne portait
qu'une moyenne par élève et par matière. Il devient un **écran de
présentation** : chaque colle notée, dans l'ordre chronologique, avec son
colleur. Un professeur y suit l'évolution de ses élèves, y compris chez les
autres colleurs de sa matière.

## 1. Ce que Sadik a fixé

- **Les colles de la matière du professeur**, et elles seules.
- **Une colonne par semaine de colle**, même si une semaine n'a de note que
  pour la moitié des élèves : l'ordre chronologique en dépend.
- **Le nom du colleur avec la note.**

## 2. Ce qui en découle (choix de l'agent)

- **La limite se tient au serveur** : un professeur ne reçoit que les colles
  de ses matières d'affectation dans chaque classe (`affectations`, l'année
  courante). Une classe où il n'a aucune matière disparaît de l'écran. Qui
  tient le temps reçoit toutes les matières, et choisit.
- **Une matière à la fois** : un sélecteur quand il y en a plusieurs.
- **Les semaines** sont celles de la classe (`semainesDeColle`, l'Agenda
  fait foi), passées ; une colle tenue hors du cycle (rattrapage) ajoute sa
  semaine. En-tête : `S{n}` du cycle et le lundi.
- **La case** : la note telle que la grille la somme, le nom du colleur
  dessous ; *abs.* pour un absent. Le jour, la note sur son barème et les
  observations dans le `title`. Deux colles la même semaine s'empilent.
- **La moyenne reste**, en dernière colonne figée : sur 20, sur la période,
  par le calcul de la fiche — celle que le devoir « Colles » reprend.
- La période (année, trimestre) filtre les semaines et la moyenne.

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — le relevé | la route limitée aux matières du professeur, les semaines de la classe ; l'écran semaine par semaine ; vérifié sur téléphone |

## 4. Recette de l'agent (2 oct., en ligne)

Compte jetable `staff` (détruit, recompté), téléphone émulé (iPhone 13) et
poste. MP2, mathématiques : S1 à S4 en en-tête, quatre colles notées
(11, 13, absent, 10,25), chacune avec son colleur ; rien ne déborde, le
tableau défile seul. Corrigé en chemin : le nom entier de l'élève, figé à
gauche, ne laissait que deux semaines lisibles — il se tronque sur
téléphone.

La limite aux matières du professeur n'a pas d'épreuve en ligne : un
jetable n'a pas de fiche, donc pas d'affectation (constat de 0.22).
