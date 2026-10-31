-- 0162 — L'article lié à Contenu (chantier 0.32.15, lot 5).
--
-- Un article ou un tutoriel du Mur peut désigner, au lieu de son texte, la
-- racine d'un projet dans le Contenu de son auteur (Sadik, 31 oct.) : lu
-- vivant, au nom de l'auteur, comme un document publié du LMS (0.32.5).
-- Vide : l'article garde son texte, comme avant.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_articles ADD COLUMN IF NOT EXISTS document text;
