# Journal — 0.22.23

## 16 déc. 2026

**Question → réponse (Sadik) — par élève, ou par groupe ?** Trois voies
présentées : des groupes neufs pour le T2 dans le modèle d'aujourd'hui ; des
appartenances datées ; la séance qui porte ses élèves. Réponse : la
troisième, avec un colloscope par trimestre. Elle reprend la refonte
écartée le 10 nov. (0.22.16), rouverte par Sadik.

**Chemin écarté — dater les appartenances aux groupes.** Chaque lecture
aurait dû chercher le groupe au jour de la colle, et la contrainte de
partition (un élève, une cohorte par série) se serait faite par intervalle :
autant de code touché que la séance qui porte ses élèves, en plus fragile.

**Contradiction — « les évaluations survivent » à un ré-import.** Le
commentaire d'`ecrireColloscope` l'affirme ; elles restent en base, mais le
relevé les retrouve par `seances.creneau_colle_id`, que la suppression des
créneaux vide. D'où le lot 3, avant tout import d'un colloscope du T2.

**Question → réponse (Sadik) — la semaine du 14 déc.** « Que l'ancienne
programmation disparaisse complètement pour laisser place à la nouvelle
[…] le programme de cette semaine risque de devenir celui du trimestre. »
D'où le lot 3 avant le lot 4 : le colloscope du T2 part du 14 déc., d'une
colonne ; ce que la semaine portait en rattrapages et en annulations du T1
y passe.

**Chemin écarté — dater les lignes du colloscope plutôt que le
colloscope.** Un seul colloscope par classe, des lignes du T1 et du T2 côte
à côte : le nombre de colonnes et le départ de la rotation sont du
colloscope, pas de la ligne ; une rotation du T2 d'une autre longueur
n'aurait pas tenu.

**Contradiction — les bornes du colloscope des niveaux finissent le
19 déc.** (6 sept. → 19 déc., pour tous les niveaux) : le T2 n'a qu'une
semaine tant que la direction ne les prolonge pas. Le trimestre de l'Agenda
(« Deuxième trimestre ») commence, lui, le 6 déc.
