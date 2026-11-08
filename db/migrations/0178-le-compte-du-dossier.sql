-- 0178 — Le compte du dossier d'une publication (chantier 0.42, lot 10.3).
--
-- Le dossier d'une publication vit dans le compte `lms` (le Drive du
-- centre) ou, depuis 0.42, chez son auteur (FOUNDATIONS, 8 nov.). Cette
-- colonne dit lequel : nulle, `lms`. Le code qui lit les deux formes se
-- déploie avant toute copie.
--
-- **Additive**, passée avant la bascule qui la lit.

ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS compte text;
