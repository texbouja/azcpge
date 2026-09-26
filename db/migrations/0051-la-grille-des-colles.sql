-- 0051 — La grille de notation des colles (chantier 0.22, lot 2).
--
-- **Une décision administrative, pour l'année** : pour chaque matière de
-- colle, ses rubriques (« maîtrise du cours », « initiative »…) et le maximum
-- de chacune. La direction la pose dans SIS › Paramètres ; le colleur note
-- avec (lot 7).
--
-- **La note d'une colle est la somme des rubriques** : aucune colonne de
-- total, ni ici ni plus tard. Un total stocké diverge de ses rubriques au
-- premier maximum corrigé.
--
-- **Les rubriques gardent leur identifiant** d'une correction à l'autre : les
-- évaluations du lot 7 les référenceront. La route met à jour en place, elle
-- ne supprime pas pour recréer.
--
-- **Additive.** Aucune table existante ne change.

CREATE TABLE IF NOT EXISTS grille_colles (
  id text PRIMARY KEY,
  annee text NOT NULL,
  matiere_id text NOT NULL REFERENCES matieres(id),
  -- L'ordre d'affichage, dans la carte de la matière.
  rang integer NOT NULL,
  -- Ce que la direction a écrit, tel quel.
  libelle text NOT NULL,
  maximum numeric(5, 2) NOT NULL,

  CONSTRAINT grille_colles_libelle_non_vide CHECK (length(btrim(libelle)) > 0),
  CONSTRAINT grille_colles_maximum_positif CHECK (maximum > 0),
  -- Différée : échanger deux libellés dans une même correction ne doit pas
  -- buter sur l'état intermédiaire.
  CONSTRAINT grille_colles_unique UNIQUE (annee, matiere_id, libelle) DEFERRABLE INITIALLY DEFERRED
);

CREATE INDEX IF NOT EXISTS grille_colles_matiere ON grille_colles (annee, matiere_id, rang);

-- La direction pose la grille ; le staff et le colleur la lisent — le colleur
-- note avec. L'administration applicative n'y lit rien (décision 8).
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'grille_colles', 'consulter', 'lecture'),
  ('superStaff', 'grille_colles', 'ecrire',    'ecriture'),
  ('staff',      'grille_colles', 'consulter', 'lecture'),
  ('tutor',      'grille_colles', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
