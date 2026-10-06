-- 0113 — Les trois contenus d'une planche (chantier 0.22.8).
--
-- Une planche ne portait qu'un contenu, celui de son mode : passer d'un
-- onglet à l'autre convertissait (riche ↔ Markdown, avec des pertes) ou
-- jetait (vers Fichier). Chaque onglet garde désormais le sien — le texte
-- riche, le Markdown, le fichier — et l'énoncé les cumule dans cet ordre.
-- `mode` ne dit plus que l'onglet laissé ouvert ; `source` reste lu en repli
-- tant que des lignes n'ont pas leurs colonnes, puis ne sert plus.
--
-- **Additive**, passée avant la bascule qui l'emploie.

ALTER TABLE colles_planches ADD COLUMN IF NOT EXISTS riche text;
ALTER TABLE colles_planches ADD COLUMN IF NOT EXISTS markdown text;

UPDATE colles_planches SET riche = source WHERE mode = 'riche' AND riche IS NULL AND source IS NOT NULL;
UPDATE colles_planches SET markdown = source WHERE mode = 'markdown' AND markdown IS NULL AND source IS NOT NULL;
