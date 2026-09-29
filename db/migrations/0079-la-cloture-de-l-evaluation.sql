-- 0079 — La clôture de l'évaluation (chantier 0.22, lot 7.1).
--
-- L'évaluation d'une colle s'ouvre au début du créneau ; le colleur la
-- **clôt** une fois le rapport complété — au plus tard 24 h après la fin du
-- créneau, où elle se ferme d'elle-même (Sadik, 30 sept.). Une par colle :
-- créneau et semaine.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colles_clotures (
  creneau_id text NOT NULL,
  semaine date NOT NULL,
  close_le timestamptz NOT NULL DEFAULT now(),
  close_par text NOT NULL,
  PRIMARY KEY (creneau_id, semaine)
);
