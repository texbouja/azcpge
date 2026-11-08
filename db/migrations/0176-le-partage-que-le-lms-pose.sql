-- 0176 — Le partage que le LMS pose (chantier 0.42, lot 8).
--
-- Le dossier d'une publication est à son auteur, qui peut le partager
-- lui-même dans Files (0.42, § 3, 6). Le LMS retient ici les entrées qu'il
-- a posées la dernière fois : au geste suivant, il réécrit celles-là et
-- garde les autres. Nulle : rien de retenu encore — tout le partage posé
-- passe pour le sien.
--
-- **Additive**, passée avant la bascule qui la lit.

ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS partage_pose jsonb;
