-- 0135 — La rubrique du blog (chantier 0.63, lot 1).
--
-- Le blog a deux écrans, *Articles* et *Tutoriels* : un article appartient
-- à l'un ou à l'autre. Les articles existants — Markdown, LaTeX, Files —
-- sont des modes d'emploi de la plateforme : des tutoriels (Sadik, 17 oct.).
--
-- **Additive**, passée **avant** la bascule : l'ancien code ignore la
-- colonne, et ce qu'il écrit entre les deux est un article.

ALTER TABLE lms_articles ADD COLUMN rubrique text NOT NULL DEFAULT 'article'
  CHECK (rubrique IN ('article', 'tutoriel'));

UPDATE lms_articles SET rubrique = 'tutoriel';
