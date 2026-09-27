-- 0068 — La matière d'une cohorte (chantier 0.14, lot 8).
--
-- Une cohorte de professeur (0.20.1) porte sa matière — un soutien de
-- mathématiques. Les officielles n'en montrent pas : la colle d'un groupe
-- passe par plusieurs matières au fil du cycle.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE cohortes ADD COLUMN IF NOT EXISTS matiere_id text REFERENCES matieres(id);
