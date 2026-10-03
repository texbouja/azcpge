-- 0098 — La publication des rapports de colle (chantier 0.22.2, lot 2).
--
-- Le rapport n'était qu'un courrier. Il devient une page de l'élève, que le
-- colleur publie : une publication par colle (créneau et semaine), et la
-- case de l'énoncé à l'écran. Le rapport complet reste marqué, élève par
-- élève, par `colles_evaluations.rapport_envoye_le` — le PDF parti.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colles_publications (
  creneau_id text NOT NULL,
  semaine date NOT NULL,
  publie_le timestamptz NOT NULL DEFAULT now(),
  publie_par text NOT NULL,
  enonce_a_l_ecran boolean NOT NULL DEFAULT false,
  PRIMARY KEY (creneau_id, semaine)
);
