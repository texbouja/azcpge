-- **Les dispenses** (Sadik, 25 nov. 2026 : « Certains centres de prépas au
-- Maroc reçoivent des élèves étrangers qui n'ont donc pas à passer les
-- épreuves CAT »).
--
-- Un élève dispensé d'une matière, pour l'année : posée une fois, sur son
-- inscription. Ses devoirs de la matière ne l'attendent pas, et sa moyenne
-- générale se calcule sans elle. Additive : une table nouvelle, vide.
CREATE TABLE IF NOT EXISTS dispenses (
  annee text NOT NULL,
  personne_id text NOT NULL REFERENCES personnes(id) ON DELETE CASCADE,
  matiere_id text NOT NULL REFERENCES matieres(id),
  pose_par text NOT NULL,
  pose_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (annee, personne_id, matiere_id)
);
