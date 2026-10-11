-- 0126 — Le mur (chantier 0.34, lot 1).
--
-- **L'annonce** : un titre, un texte tel qu'écrit, un public. Elle naît de
-- *Nouvelle annonce*, du bouton *Annonce* d'un cours, d'une publication
-- rendue visible avec *Prévenir*, ou d'une activité formée ; elle garde de
-- quoi refaire son lien (la matière d'un cours, la publication, l'activité),
-- jamais le lien lui-même.
--
-- **Le titre et le texte sont ceux qu'on a écrits** : ceux d'une annonce
-- libre ou d'un cours. L'annonce d'une publication ou d'une activité n'en a
-- pas — elle les lit chez elles, sans les recopier (AGENTS.md).
--
-- **Le public est ce qu'on a coché** : une classe entière reste une classe
-- (un élève arrivé après la lit), une sélection partielle est retenue
-- personne par personne, une activité reste une activité.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS lms_annonces (
  id             text PRIMARY KEY,
  auteur         text NOT NULL,
  annee          text NOT NULL,
  origine        text NOT NULL,
  titre          text,
  texte          text,
  matiere_id     text REFERENCES matieres(id),
  publication_id text REFERENCES lms_publications(id) ON DELETE CASCADE,
  cohorte_id     text REFERENCES cohortes(id) ON DELETE CASCADE,
  emise_le       timestamptz NOT NULL DEFAULT now(),
  retiree_le     timestamptz,
  CONSTRAINT lms_annonces_origine CHECK (origine IN ('libre', 'cours', 'publication', 'activite')),
  CONSTRAINT lms_annonces_ecrite CHECK (
    (origine IN ('libre', 'cours')) = (titre IS NOT NULL AND length(trim(titre)) > 0 AND texte IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS lms_annonces_annee ON lms_annonces (annee, emise_le DESC);
CREATE INDEX IF NOT EXISTS lms_annonces_auteur ON lms_annonces (auteur, annee);

CREATE TABLE IF NOT EXISTS lms_annonces_classes (
  annonce_id text NOT NULL REFERENCES lms_annonces(id) ON DELETE CASCADE,
  classe_id  text NOT NULL REFERENCES classes(id),
  PRIMARY KEY (annonce_id, classe_id)
);
CREATE INDEX IF NOT EXISTS lms_annonces_classes_classe ON lms_annonces_classes (classe_id);

CREATE TABLE IF NOT EXISTS lms_annonces_cohortes (
  annonce_id text NOT NULL REFERENCES lms_annonces(id) ON DELETE CASCADE,
  cohorte_id text NOT NULL REFERENCES cohortes(id) ON DELETE CASCADE,
  PRIMARY KEY (annonce_id, cohorte_id)
);
CREATE INDEX IF NOT EXISTS lms_annonces_cohortes_cohorte ON lms_annonces_cohortes (cohorte_id);

CREATE TABLE IF NOT EXISTS lms_annonces_personnes (
  annonce_id  text NOT NULL REFERENCES lms_annonces(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),
  PRIMARY KEY (annonce_id, personne_id)
);
CREATE INDEX IF NOT EXISTS lms_annonces_personnes_personne ON lms_annonces_personnes (personne_id);

-- **Le fil d'une annonce** : la discussion de 0.23, une nature de plus.
ALTER TABLE fils DROP CONSTRAINT IF EXISTS fils_nature_check;
ALTER TABLE fils ADD CONSTRAINT fils_nature_check
  CHECK (nature IN ('publication', 'absence', 'note', 'colle', 'seance_de_colle', 'annonce'));

-- **Qui annonce** (plan § 3) : les professeurs, le staff, le superStaff.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor',      'lms', 'annoncer', 'ecriture'),
  ('staff',      'lms', 'annoncer', 'ecriture'),
  ('superStaff', 'lms', 'annoncer', 'ecriture')
ON CONFLICT DO NOTHING;
