-- 0118 — Les simulations (chantier 0.33, lot 1).
--
-- Le colloscope des simulations est d'un niveau, non d'une classe : sa
-- classe devient facultative, son niveau s'écrit. Un seul par niveau et par
-- année. Le programme : un créneau, une semaine (son lundi), un élève.
-- Additive : passée avant la bascule qui la lit.

ALTER TABLE colloscopes ALTER COLUMN classe_id DROP NOT NULL;
ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS niveau text;
ALTER TABLE colloscopes DROP CONSTRAINT IF EXISTS colloscopes_classe_ou_niveau;
ALTER TABLE colloscopes ADD CONSTRAINT colloscopes_classe_ou_niveau
  CHECK ((nature = 'simulation' AND classe_id IS NULL AND niveau IS NOT NULL) OR (classe_id IS NOT NULL AND niveau IS NULL));
CREATE UNIQUE INDEX IF NOT EXISTS colloscopes_niveau_unique ON colloscopes (niveau, annee, nature) WHERE niveau IS NOT NULL;

CREATE TABLE IF NOT EXISTS simulations_semaines (
  creneau_id text NOT NULL REFERENCES colles_creneaux (id) ON DELETE CASCADE,
  semaine date NOT NULL,
  eleve_id text NOT NULL REFERENCES personnes (id),
  decide_par text NOT NULL,
  decide_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (creneau_id, semaine)
);
CREATE INDEX IF NOT EXISTS simulations_semaines_eleve ON simulations_semaines (eleve_id, semaine);
