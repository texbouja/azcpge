-- 0150 — Le public d'un article (Sadik, 27 oct. 2026).
--
-- Un article peut viser des filières et des années du cycle : il s'adresse
-- alors à leurs élèves et à tous leurs professeurs, toutes matières
-- confondues. Vide, il s'adresse à tout le centre — ce que sont les articles
-- d'avant.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_articles ADD COLUMN IF NOT EXISTS filieres text[] NOT NULL DEFAULT '{}';
ALTER TABLE lms_articles ADD COLUMN IF NOT EXISTS annees integer[] NOT NULL DEFAULT '{}';
