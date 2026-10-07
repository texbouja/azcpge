-- 0117 — La banque de planches (chantier 0.30, lot 2).
--
-- Un fichier de la banque d'un colleur : son nom (unique dans sa banque),
-- le texte de son `.md` tel que déposé — gelé, c'est lui que l'inclusion
-- copie —, le dossier qui le porte dans le Drive (`banques/<colleur>/<nom>/`
-- du compte `lms`). Ses images : leur nom, leur blob, leur nœud.
-- Additive : passée avant la bascule qui la lit.

CREATE TABLE IF NOT EXISTS banque_fichiers (
  id text PRIMARY KEY,
  auteur text NOT NULL,
  nom text NOT NULL,
  texte text NOT NULL,
  noeud text NOT NULL,
  depose_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT banque_fichiers_unique UNIQUE (auteur, nom)
);

CREATE TABLE IF NOT EXISTS banque_images (
  fichier_id text NOT NULL REFERENCES banque_fichiers (id) ON DELETE CASCADE,
  nom text NOT NULL,
  blob_id text NOT NULL,
  noeud text NOT NULL,
  type text NOT NULL,
  taille bigint,
  PRIMARY KEY (fichier_id, nom)
);
