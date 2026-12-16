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
