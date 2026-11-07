-- 0173 — L'article sans lien vivant (chantier 0.36.2, lot 8).
--
-- La colonne `document` (0162, 0.32.15) liait un article au Contenu de son
-- auteur. Depuis 0.36.2, la copie fait foi : tous les articles ont la
-- leur, aucun n'est plus lié (relevé du 7 nov. 2026), et le code ne la lit
-- plus depuis la bascule qui précède cette migration — jamais dans le même
-- passage.

ALTER TABLE lms_articles DROP COLUMN IF EXISTS document;
