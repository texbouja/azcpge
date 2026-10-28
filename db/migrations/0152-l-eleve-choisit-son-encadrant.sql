-- 0152 — L'élève choisit son encadrant (chantier 0.90.2, lot 1).
--
-- Une demande vise désormais **un professeur** : l'élève le choisit, le
-- professeur répond. La matière reste celle du professeur demandé. Les
-- demandes de changement de matière (0.90) n'ont pas de professeur : il
-- n'y en a aucune en ligne au 28 oct.
--
-- Le professeur **répond** aux demandes qui lui sont faites : l'action
-- `repondre` de *Suivi des élèves*, au rôle `tutor` ; la route vérifie que
-- la demande est à lui.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE tipe_demandes ADD COLUMN IF NOT EXISTS encadrant_id text REFERENCES personnes (id);
CREATE INDEX IF NOT EXISTS tipe_demandes_encadrant ON tipe_demandes (annee, encadrant_id) WHERE issue IS NULL;

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'tipe_suivi', 'repondre', 'ecriture')
ON CONFLICT DO NOTHING;
