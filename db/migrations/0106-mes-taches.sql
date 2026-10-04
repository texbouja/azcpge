-- 0106 — « Mes tâches » (chantier 0.29, lot 4).
--
-- **Sadik, 4 oct.** : dans *Le temps*, après *Ma semaine*, la liste des
-- tâches — au professeur et à l'élève. Les tâches dues ne se stockent pas :
-- elles se calculent à la lecture, comme les rappels. Seules les tâches que
-- chacun se pose vivent ici, et ne se lisent que par lui.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'taches', 'consulter', 'lecture'),
  ('tutor', 'taches', 'ecrire',    'ecriture'),
  ('eleve', 'taches', 'consulter', 'lecture'),
  ('eleve', 'taches', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS taches_personnelles (
  id text PRIMARY KEY,
  personne_id text NOT NULL REFERENCES personnes(id) ON DELETE CASCADE,
  -- Ce que la personne a écrit, et rien d'autre.
  titre text NOT NULL CHECK (length(btrim(titre)) BETWEEN 1 AND 200),
  note text CHECK (note IS NULL OR length(note) <= 2000),
  -- Le jour où elle tombe, et l'heure : murales, sans zone ; l'heure ne va pas sans le jour.
  jour date,
  heure time CHECK (heure IS NULL OR jour IS NOT NULL),
  faite_le timestamptz,
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS taches_personnelles_personne ON taches_personnelles (personne_id, faite_le);
