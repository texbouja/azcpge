-- 0169 — La direction peut accéder (chantier 0.20.7).
--
-- Sadik, 2 nov. 2026 : un professeur ferme sa publication à la direction
-- (et à l'administrateur, qui voit ce qu'elle voit) ; seuls ses élèves la
-- lisent. Ouverte par défaut : toute publication d'avant le reste.
--
-- **Additive**, passée avant la bascule qui la lit.

ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS direction_accede boolean NOT NULL DEFAULT true;
