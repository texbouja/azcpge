-- 0153 — Le fil de la carte TIPE (chantier 0.90.3, lot 1).
--
-- L'élève et son encadrant s'écrivent sous la carte : un fil de 0.23, de
-- la forme du fil d'une colle — un élève, un fil, l'année pour objet.
-- Nature nouvelle : `tipe`. La contrainte s'élargit, rien de ce qu'elle
-- admettait ne sort.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE fils DROP CONSTRAINT IF EXISTS fils_nature_check;
ALTER TABLE fils ADD CONSTRAINT fils_nature_check
  CHECK (nature IN ('publication', 'absence', 'note', 'colle', 'seance_de_colle', 'annonce', 'article', 'tipe'));
