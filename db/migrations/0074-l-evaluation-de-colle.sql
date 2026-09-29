-- 0074 — L'évaluation de colle (chantier 0.22, lot 7).
--
-- Une par créneau, semaine (son lundi) et élève : l'absence, ou une note
-- par rubrique de la grille, et les observations du colleur. **La note de
-- la colle est la somme des rubriques** (plan § 4) : aucune colonne ne la
-- porte, elle se calcule.
--
-- Les notes pointent la rubrique par son identifiant, qui survit aux
-- corrections de la grille (0.22, lot 2). **Pas de clé étrangère vers le
-- créneau ni vers l'élève** : un ré-import du colloscope recrée ses
-- créneaux, et un départ n'efface pas une évaluation — comme la planche.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colles_evaluations (
  id text PRIMARY KEY,
  creneau_id text NOT NULL,
  semaine date NOT NULL,
  eleve_id text NOT NULL,
  absent boolean NOT NULL DEFAULT false,
  observations text,
  auteur text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz,
  CONSTRAINT colles_evaluations_unique UNIQUE (creneau_id, semaine, eleve_id)
);

CREATE TABLE IF NOT EXISTS colles_evaluations_notes (
  evaluation_id text NOT NULL REFERENCES colles_evaluations (id) ON DELETE CASCADE,
  rubrique_id text NOT NULL REFERENCES grille_colles (id),
  note numeric(5, 2) NOT NULL CHECK (note >= 0),
  PRIMARY KEY (evaluation_id, rubrique_id)
);

CREATE INDEX IF NOT EXISTS colles_evaluations_eleve ON colles_evaluations (eleve_id, semaine);
