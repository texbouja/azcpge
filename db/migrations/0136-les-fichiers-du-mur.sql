-- 0136 — Les fichiers du Mur (chantier 0.66, lot 1).
--
-- Une annonce, un article ou un tutoriel joint des fichiers, les images
-- surtout ; l'un d'eux peut être l'illustration, montrée sur la carte et là où
-- le texte écrit ![[illustration]]. Les fichiers vivent dans le compte `lms`,
-- sous la racine *Mur* ; une ligne par fichier dit à qui il est, et ce qu'il
-- pèse au quota de qui l'a déposé.
--
-- **Additive**, passée **avant** la bascule : l'ancien code ignore la table.

CREATE TABLE lms_mur_fichiers (
  id text PRIMARY KEY,
  annonce_id text REFERENCES lms_annonces (id) ON DELETE CASCADE,
  article_id text REFERENCES lms_articles (id) ON DELETE CASCADE,
  -- Le nom par lequel le texte l'appelle (![[nom]]), unique dans sa publication.
  nom text NOT NULL,
  -- Le FileNode, dans le compte `lms`.
  noeud text NOT NULL,
  type text NOT NULL,
  taille bigint NOT NULL CHECK (taille >= 0),
  -- Qui l'a déposé : son quota le porte.
  depose_par text NOT NULL,
  illustration boolean NOT NULL DEFAULT false,
  depose_le timestamptz NOT NULL DEFAULT now(),
  CHECK ((annonce_id IS NULL) <> (article_id IS NULL))
);

CREATE UNIQUE INDEX lms_mur_fichiers_nom_annonce ON lms_mur_fichiers (annonce_id, nom) WHERE annonce_id IS NOT NULL;
CREATE UNIQUE INDEX lms_mur_fichiers_nom_article ON lms_mur_fichiers (article_id, nom) WHERE article_id IS NOT NULL;
-- Une illustration au plus par publication.
CREATE UNIQUE INDEX lms_mur_fichiers_illustration_annonce ON lms_mur_fichiers (annonce_id) WHERE illustration AND annonce_id IS NOT NULL;
CREATE UNIQUE INDEX lms_mur_fichiers_illustration_article ON lms_mur_fichiers (article_id) WHERE illustration AND article_id IS NOT NULL;
CREATE INDEX lms_mur_fichiers_depose_par ON lms_mur_fichiers (depose_par);
