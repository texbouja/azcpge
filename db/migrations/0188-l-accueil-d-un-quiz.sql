-- **L'accueil d'un quiz** (chantier 0.68, Sadik, 18 nov. 2026).
--
-- Deux textes de l'auteur, montrés avant la première question et sur la
-- carte du quiz : ce qu'il évalue (`description`), ce qu'il suppose acquis
-- (`prerequis`). Markdown et formules `$…$`, comme le reste.
ALTER TABLE formulaires ADD COLUMN IF NOT EXISTS description text;
ALTER TABLE formulaires ADD COLUMN IF NOT EXISTS prerequis text;
