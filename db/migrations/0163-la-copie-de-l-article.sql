-- 0163 — La copie de l'article (chantier 0.36.2, lot 3).
--
-- Tout article et tout tutoriel du Mur a sa copie dans le compte `lms`,
-- sous `Articles/` ou `Tutoriels/` (Sadik, 1ᵉʳ nov.) : la copie fait foi.
-- `copie` désigne son document principal ; son dossier est son parent.
-- Vide : l'article n'a pas encore été repris (lot 5) — il se lit comme avant.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_articles ADD COLUMN IF NOT EXISTS copie text;
