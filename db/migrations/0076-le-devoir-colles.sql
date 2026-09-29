-- 0076 — Le devoir « Colles » (chantier 0.22, lot 9).
--
-- Une moyenne de colles peut compter comme un DS (plan § 6) : le staff pose
-- un devoir dans l'agenda, et le déclare ici tiré des colles. **Ses notes ne
-- s'écrivent nulle part** : chaque calcul de moyenne les lit dans les
-- évaluations de colle de sa matière, sur son trimestre. Nulle, la source
-- dit « des copies, saisies une à une ».
--
-- **Additive**, passée avant la bascule.

ALTER TABLE devoirs ADD COLUMN IF NOT EXISTS source text;
ALTER TABLE devoirs DROP CONSTRAINT IF EXISTS devoirs_source;
ALTER TABLE devoirs ADD CONSTRAINT devoirs_source CHECK (source IS NULL OR source = 'colles');
