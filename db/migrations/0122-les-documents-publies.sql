-- 0122 — Les documents publiés (chantier 0.32.5, lot 3).
--
-- Un document de Contenu se lie à une publication, sans copie : les élèves
-- lisent ce qui est enregistré, rendu à la volée. La ligne ne porte que le
-- lien — le document vit dans les Files de l'auteur de la publication ; son
-- nom et son texte s'y lisent.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS lms_documents_publies (
  id             text PRIMARY KEY,
  publication_id text NOT NULL REFERENCES lms_publications(id) ON DELETE CASCADE,
  document       text NOT NULL,
  rang           integer NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS lms_documents_publies_publication ON lms_documents_publies (publication_id, rang);
