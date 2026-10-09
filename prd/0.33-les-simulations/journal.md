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
