-- **L'ouverture aux quiz, retirée** (chantier 0.68.4, lot 7).
--
-- Un quiz est une catégorie de publication : tout cours et toute activité
-- en reçoivent. La table des cours ouverts aux quiz et la case des
-- activités (0190) n'ont plus d'usage ; le code qui les lisait est retiré
-- et déployé avant ce passage.
DROP TABLE IF EXISTS lms_quiz_cours;
ALTER TABLE cohortes DROP COLUMN IF EXISTS quiz;
