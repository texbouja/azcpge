-- 0049 — La catégorie a son signe (chantier 0.20, retouche du fil).
--
-- Le fil d'un cours ne garde plus une barre de filtres : les catégories se
-- choisissent dans un menu, et chacune s'y reconnaît à un disque de couleur
-- portant son nom court. Le nom court et la couleur sont ce que
-- l'administration décide, comme le nom : ils vivent avec lui.
--
-- La couleur est une clé de la palette des étiquettes de Mail
-- (`KEYWORD_PALETTE`) : le LMS parle la même langue visuelle que le courrier.
--
-- Additive : l'ancien code ignore ces colonnes.

ALTER TABLE lms_categories ADD COLUMN IF NOT EXISTS abrege text;
ALTER TABLE lms_categories ADD COLUMN IF NOT EXISTS couleur text;

UPDATE lms_categories SET abrege = v.abrege, couleur = v.couleur
FROM (VALUES
  ('cours',     'Crs', 'blue'),
  ('exercices', 'Exo', 'green'),
  ('ds',        'DS',  'red'),
  ('dl',        'DL',  'orange'),
  ('synthese',  'SS',  'purple'),
  ('concours',  'SC',  'teal')
) AS v(id, abrege, couleur)
WHERE lms_categories.id = v.id AND lms_categories.abrege IS NULL;
