-- 0144 — Une colle reprogrammée pour une semaine (chantier 0.03.3, lot C3).
--
-- Le colloscope programme l'année ; une semaine peut déplacer une colle —
-- jour, heure, salle, colleur — ou la supprimer, sans toucher aux autres.
-- La colle garde son créneau et sa semaine : ses évaluations, planches et
-- rapports la suivent. Pas de clé vers le créneau, comme la planche : un
-- ré-import recrée le créneau.
--
-- **Additive**, passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS colles_reprogrammations (
  creneau_id  text NOT NULL,
  semaine     date NOT NULL,
  annulee     boolean NOT NULL DEFAULT false,
  jour        integer CHECK (jour BETWEEN 1 AND 7),
  debut       text,
  salle       text,
  colleur_id  text REFERENCES personnes(id),
  modifie_le  timestamptz NOT NULL DEFAULT now(),
  modifie_par text NOT NULL,
  PRIMARY KEY (creneau_id, semaine),
  CHECK (annulee OR (jour IS NOT NULL AND debut IS NOT NULL))
);
