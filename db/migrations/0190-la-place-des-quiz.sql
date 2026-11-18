-- **La place des quiz** (chantier 0.68.2, Sadik, 18 nov. 2026).
--
-- Une activité s'ouvre aux quiz par une case (un DS, devoir sur table, n'en
-- a pas) ; un cours, par son professeur, dans ses paramètres. Sans cela, ni
-- rubrique dans la section Quiz, ni quiz à y écrire.
-- Additive. Ce qui porte déjà un quiz est ouvert : le cours MP2 · Maths
-- (le quiz EVN) ; aucune activité.
ALTER TABLE cohortes ADD COLUMN IF NOT EXISTS quiz boolean NOT NULL DEFAULT false;

UPDATE cohortes k SET quiz = true
  FROM formulaires_cohortes fc JOIN formulaires f ON f.id = fc.formulaire_id AND f.nature = 'quiz'
 WHERE fc.cohorte_id = k.id;

CREATE TABLE IF NOT EXISTS lms_quiz_cours (
  annee text NOT NULL,
  classe_id text NOT NULL,
  matiere_id text NOT NULL,
  ouvert_par text NOT NULL,
  ouvert_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (annee, classe_id, matiere_id)
);

INSERT INTO lms_quiz_cours (annee, classe_id, matiere_id, ouvert_par)
SELECT DISTINCT f.annee, fc.classe_id, f.matiere_id, f.auteur
  FROM formulaires f JOIN formulaires_classes fc ON fc.formulaire_id = f.id
 WHERE f.nature = 'quiz' AND f.espace = 'lms' AND f.matiere_id IS NOT NULL
ON CONFLICT DO NOTHING;
