-- 0094 — Le programme de colle de la semaine (chantier 0.28, lot 1).
--
-- Posé par le professeur de la matière dans la classe, pour toutes les colles
-- de la matière cette semaine-là. `colles_programmes` (par créneau) ne
-- s'écrit plus mais reste : ses lignes sont le repli des semaines passées.
--
-- **Additive.**

CREATE TABLE IF NOT EXISTS colles_programmes_semaine (
  classe_id   text NOT NULL REFERENCES classes(id),
  matiere_id  text NOT NULL REFERENCES matieres(id),
  semaine     date NOT NULL,
  notions     jsonb NOT NULL,
  mode        text NOT NULL,
  details     text NOT NULL DEFAULT '',
  auteur      text NOT NULL,
  publie_le   timestamptz NOT NULL DEFAULT now(),
  modifie_le  timestamptz,
  PRIMARY KEY (classe_id, matiere_id, semaine)
);

-- Le rappel du vendredi, une fois par semaine et par cours (lot 6).
CREATE TABLE IF NOT EXISTS colles_programmes_rappels (
  classe_id   text NOT NULL,
  matiere_id  text NOT NULL,
  semaine     date NOT NULL,
  envoye_le   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (classe_id, matiere_id, semaine)
);
