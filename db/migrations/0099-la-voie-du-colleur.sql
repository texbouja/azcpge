-- 0099 — La voie du colleur (chantier 0.22.2, lot 3).
--
-- Chaque colleur choisit, dans ses Paramètres, comment ses rapports se
-- publient : à sa main (`intention`), ou à la clôture de l'évaluation, les
-- énoncés en fin de semaine (`fin_de_semaine`). Sans ligne, la seconde :
-- l'élève a sa note aussitôt, et l'énoncé ne circule pas avant son heure.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colles_voies (
  personne_id text PRIMARY KEY,
  voie text NOT NULL CHECK (voie IN ('intention', 'fin_de_semaine')),
  modifie_le timestamptz NOT NULL DEFAULT now()
);
