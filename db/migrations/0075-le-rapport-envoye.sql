-- 0075 — Le rapport envoyé (chantier 0.22, lot 8).
--
-- Le jour où le rapport de colle est parti vers l'élève. Une évaluation
-- modifiée après (`modifie_le` plus récent) se renvoie ; les autres ne
-- partent pas deux fois.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE colles_evaluations ADD COLUMN IF NOT EXISTS rapport_envoye_le timestamptz;
