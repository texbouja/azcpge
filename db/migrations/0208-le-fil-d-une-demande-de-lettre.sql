-- 0208 — Le fil d'une demande de lettre (chantier 0.97 ; Sadik, 13 déc.).
--
-- L'élève et l'enseignant de la demande s'écrivent sous elle : un fil de
-- 0.23, de la forme du fil d'une colle ou du TIPE — un élève, un fil, la
-- demande pour objet. Nature nouvelle : `recommandation`. La contrainte
-- s'élargit, rien de ce qu'elle admettait ne sort.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE fils DROP CONSTRAINT IF EXISTS fils_nature_check;
ALTER TABLE fils ADD CONSTRAINT fils_nature_check
  CHECK (nature IN ('publication', 'absence', 'note', 'colle', 'seance_de_colle', 'annonce', 'article', 'tipe', 'recommandation'));
