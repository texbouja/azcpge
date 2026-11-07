-- 0172 — La version en édition d'un article (chantier 0.36.3).
--
-- Ce que l'auteur écrit, enregistré de lui-même pendant qu'il écrit, à part
-- de la version publiée : `{ titre, resume, pages, filieres, annees, source,
-- enregistreeLe }`. « Publier » la recopie dans l'article et sa copie, puis
-- la vide. Nulle : rien en cours. Les lecteurs ne la lisent jamais.
--
-- **Additive**, passée avant la bascule qui la lit.

ALTER TABLE lms_articles ADD COLUMN IF NOT EXISTS edition jsonb;
