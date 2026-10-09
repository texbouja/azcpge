# 0.33 — journal

## 9 oct. 2026

**Question → réponse (Sadik).** Par niveau ; une heure ; le samedi 14 h est
une échéance, pas un gel ; le rapport est celui d'une colle.

**Chemin écarté — des tables à part pour les simulations.** Planches,
dépôt, évaluation et rapports retrouvent leur séance par
`seances.creneau_colle_id`, clé vers `colles_creneaux` (0056, `ON DELETE
SET NULL`). Des créneaux de simulation ailleurs obligeaient à dédoubler ce
chemin ou à lâcher la clé — et avec elle le relâchement des séances quand
un colloscope se réimporte. Le colloscope prend plutôt un niveau, sa
classe devenant facultative : six appels à reprendre, relevés par le
compilateur.

**Contradiction — le superstaff n'avait pas *Mes tâches*.** L'écran
n'était ouvert qu'aux professeurs et aux élèves (0106) : la tâche du
programme des simulations ne lui parvenait pas (404 à la recette).
L'écran lui est ouvert (0119). En chemin, la tâche comptait le calendrier
de la démonstration (« DÉMO ») parmi les niveaux réels : elle ne lit plus
que les niveaux qui ont des classes réelles.

**Contradiction — un colloscope a au moins une colonne** (0055,
`colloscopes_colonnes_check`). Celui des simulations n'a pas de rotation :
il en déclare une, formelle.
