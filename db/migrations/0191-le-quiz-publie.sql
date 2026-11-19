-- **Le quiz publié** (chantier 0.68.4, Sadik, 19 nov. 2026).
--
-- Un quiz se publie dans le fil d'un cours ou d'une activité, catégorie
-- *Quiz*. Sa référence est un fichier `.quiz.json` du Contenu de l'auteur
-- (`quiz_document`, son nœud) ; la publication porte aussi le quiz que les
-- élèves remplissent (`formulaire_id`), tiré du fichier, où vivent leurs
-- copies.
-- Additive. Le quiz existant rejoint une publication au lot 5.
INSERT INTO lms_categories (id, nom, abrege, couleur, rang)
VALUES ('quiz', 'Quiz', 'Qz', 'purple', 7)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS formulaire_id text UNIQUE REFERENCES formulaires(id);
ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS quiz_document text;
