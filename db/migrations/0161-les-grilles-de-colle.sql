-- 0161 — Les grilles de colle (chantier 0.22.12, lot 1).
--
-- Une matière peut avoir plusieurs types de colle, donc plusieurs grilles
-- (Sadik, 31 oct.). Une grille porte ses rubriques ; une colle note avec
-- une grille, choisie une fois pour toutes ses fiches.
--
-- **Additive**, passée avant la bascule : l'ancien code lit les rubriques
-- sans leur grille, et n'écrit aucune des deux tables nouvelles.

CREATE TABLE colles_grilles (
  id         text PRIMARY KEY,
  annee      text NOT NULL,
  matiere_id text NOT NULL REFERENCES matieres(id),
  -- Ce que la Direction a écrit ; rien pour la grille unique d'une matière.
  nom        text,
  par_defaut boolean NOT NULL DEFAULT false,
  cree_le    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX colles_grilles_par_defaut ON colles_grilles (annee, matiere_id) WHERE par_defaut;
CREATE INDEX colles_grilles_matiere ON colles_grilles (annee, matiere_id);

ALTER TABLE grille_colles ADD COLUMN grille_id text REFERENCES colles_grilles(id);

-- La reprise : la grille de chaque matière devient sa grille par défaut.
INSERT INTO colles_grilles (id, annee, matiere_id, par_defaut)
SELECT gen_random_uuid()::text, annee, matiere_id, true
FROM (SELECT DISTINCT annee, matiere_id FROM grille_colles) g;

UPDATE grille_colles r SET grille_id = g.id
FROM colles_grilles g
WHERE g.annee = r.annee AND g.matiere_id = r.matiere_id;

-- Un libellé est unique dans sa grille, plus dans sa matière.
ALTER TABLE grille_colles DROP CONSTRAINT grille_colles_unique;
ALTER TABLE grille_colles ADD CONSTRAINT grille_colles_unique_par_grille UNIQUE (grille_id, libelle) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX grille_colles_grille ON grille_colles (grille_id, rang);

-- La grille d'une colle : posée à sa première fiche.
CREATE TABLE colles_grilles_choisies (
  creneau_id text NOT NULL,
  semaine    date NOT NULL,
  grille_id  text NOT NULL REFERENCES colles_grilles(id),
  PRIMARY KEY (creneau_id, semaine)
);

-- Les colles déjà notées : la grille de leurs notes.
INSERT INTO colles_grilles_choisies (creneau_id, semaine, grille_id)
SELECT DISTINCT e.creneau_id, e.semaine, r.grille_id
FROM colles_evaluations e
JOIN colles_evaluations_notes n ON n.evaluation_id = e.id
JOIN grille_colles r ON r.id = n.rubrique_id
WHERE r.grille_id IS NOT NULL
ON CONFLICT DO NOTHING;
