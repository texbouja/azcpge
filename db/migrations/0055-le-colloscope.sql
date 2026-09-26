-- 0055 — Le colloscope, table sans dates (chantier 0.22, lot 3).
--
-- **Une table logique, par classe et par année.** Chaque *ligne* porte une
-- suite de groupes — une colonne par semaine du cycle — et deux ou trois
-- *créneaux* qui la partagent (un scientifique, un de langue, parfois la
-- chimie). La rotation appartient à la ligne : la recopier sur chaque
-- créneau dupliquerait une donnée.
--
-- **Aucune date ici** : les semaines se calculent de la fenêtre *Colloscope*
-- de l'Agenda, vacances retirées (`lib/sis/colles-dates.ts`).
--
-- **Ce qui n'est pas fixé reste nul** — le colloscope du staff l'écrit
-- `A DEF` : un jour, une heure, une salle, et même un colleur.
--
-- **Un ré-import remplace** lignes, rotation et créneaux d'une classe ; les
-- rattrapages et les évaluations, qui appartiennent à des élèves et à des
-- dates, ne pointent pas ces lignes.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colloscopes (
  id text PRIMARY KEY,
  classe_id text NOT NULL REFERENCES classes(id),
  annee text NOT NULL,
  -- Le nombre de colonnes du cycle (10 en MP, 8 en MPSI).
  colonnes integer NOT NULL CHECK (colonnes BETWEEN 1 AND 40),
  importe_le timestamptz NOT NULL DEFAULT now(),
  importe_par text NOT NULL,
  CONSTRAINT colloscopes_unique UNIQUE (classe_id, annee)
);

CREATE TABLE IF NOT EXISTS colles_lignes (
  id text PRIMARY KEY,
  colloscope_id text NOT NULL REFERENCES colloscopes(id) ON DELETE CASCADE,
  rang integer NOT NULL,
  CONSTRAINT colles_lignes_unique UNIQUE (colloscope_id, rang)
);

-- Le groupe par son nom, tel que l'inscription le porte (`inscriptions.groupe_colle`).
CREATE TABLE IF NOT EXISTS colles_rotation (
  ligne_id text NOT NULL REFERENCES colles_lignes(id) ON DELETE CASCADE,
  colonne integer NOT NULL CHECK (colonne >= 1),
  groupe text NOT NULL CHECK (length(groupe) BETWEEN 1 AND 20 AND groupe = upper(btrim(groupe))),
  PRIMARY KEY (ligne_id, colonne)
);

CREATE TABLE IF NOT EXISTS colles_creneaux (
  id text PRIMARY KEY,
  ligne_id text NOT NULL REFERENCES colles_lignes(id) ON DELETE CASCADE,
  position integer NOT NULL,
  matiere_id text NOT NULL REFERENCES matieres(id),
  -- Nul : `A DEF`.
  colleur_id text REFERENCES personnes(id),
  jour integer CHECK (jour BETWEEN 1 AND 7),
  -- Heure murale de début, `HH:MM` : une colle dure une heure.
  debut text CHECK (debut ~ '^[0-2][0-9]:[0-5][0-9]$'),
  salle text,
  CONSTRAINT colles_creneaux_unique UNIQUE (ligne_id, position)
);

CREATE INDEX IF NOT EXISTS colles_creneaux_colleur ON colles_creneaux (colleur_id);

-- **Un colleur écrit en toutes lettres se confirme une fois** : le nom écrit,
-- normalisé sans civilité, et la personne retenue.
CREATE TABLE IF NOT EXISTS colles_colleurs_noms (
  nom_ecrit text PRIMARY KEY,
  personne_id text NOT NULL REFERENCES personnes(id),
  retenu_le timestamptz NOT NULL DEFAULT now(),
  retenu_par text NOT NULL
);

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'colloscope', 'consulter', 'lecture'),
  ('superStaff', 'colloscope', 'ecrire',    'ecriture'),
  ('staff',      'colloscope', 'consulter', 'lecture'),
  ('staff',      'colloscope', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
