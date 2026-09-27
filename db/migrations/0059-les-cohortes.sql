-- 0059 — Les cohortes (chantier 0.14, lot 1).
--
-- **La classe** est l'inscription de la rentrée, sans activité. **La
-- cohorte** est un ensemble d'élèves attaché à une activité : une nature,
-- des animateurs, une période de vie, des droits fixés à sa naissance selon
-- sa nature (Sadik, 27 sept.). Elle n'existe pas dans Stalwart.
--
-- **La série porte la partition.** Les dix groupes de colle d'une classe
-- forment une série : chaque élève y est dans un groupe, et un seul. La base
-- le tient — les membres portent la série sous une clé étrangère composite
-- vers (cohorte, série), et l'unicité (série, élève) fait le reste. **Toute
-- cohorte a une série** : une clé composite dont une colonne est nulle n'est
-- pas vérifiée (MATCH SIMPLE), et une cohorte sans série échapperait à la
-- règle. Une cohorte isolée (un soutien) a la sienne, seule.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS cohortes_natures (
  id text PRIMARY KEY,
  -- Officielle : formée par la direction, dans Scolarité. Sinon : par le
  -- professeur, dans le LMS (0.20.1).
  officielle boolean NOT NULL,
  -- Faux pour la simulation de l'oral : ni notes, ni moyennes, ni bulletin.
  evaluee boolean NOT NULL,
  -- Les droits donnés à la naissance ; le créateur les ajuste ensuite.
  droit_membres text NOT NULL CHECK (droit_membres IN ('editer', 'lire', 'commenter')),
  droit_animateurs text NOT NULL CHECK (droit_animateurs IN ('editer', 'lire', 'commenter'))
);

INSERT INTO cohortes_natures (id, officielle, evaluee, droit_membres, droit_animateurs) VALUES
  ('colle',      true,  true,  'lire', 'editer'),
  ('simulation', true,  false, 'lire', 'editer'),
  ('tp',         true,  true,  'lire', 'editer'),
  ('soutien',    false, true,  'lire', 'editer')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS cohortes_series (
  id text PRIMARY KEY,
  annee text NOT NULL,
  nature text NOT NULL REFERENCES cohortes_natures(id),
  libelle text NOT NULL CHECK (length(btrim(libelle)) BETWEEN 1 AND 80),
  cree_par text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cohortes_series_unique UNIQUE (annee, nature, libelle)
);

CREATE TABLE IF NOT EXISTS cohortes (
  id text PRIMARY KEY,
  annee text NOT NULL,
  serie_id text NOT NULL REFERENCES cohortes_series(id),
  nom text NOT NULL CHECK (length(btrim(nom)) BETWEEN 1 AND 40),
  -- La période de vie, en jours muraux.
  debut_le date NOT NULL,
  fin_le date NOT NULL,
  origine text NOT NULL CHECK (origine IN ('officielle', 'professeur')),
  -- `liste` : choisis un à un ; `classe` : les élèves des classes, lus
  -- dans les inscriptions, jamais recopiés (le cours, 0.20.1).
  membres_par text NOT NULL DEFAULT 'liste' CHECK (membres_par IN ('liste', 'classe')),
  droit_membres text NOT NULL CHECK (droit_membres IN ('editer', 'lire', 'commenter')),
  droit_animateurs text NOT NULL CHECK (droit_animateurs IN ('editer', 'lire', 'commenter')),
  cree_par text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cohortes_periode CHECK (fin_le >= debut_le),
  CONSTRAINT cohortes_nom_unique UNIQUE (serie_id, nom),
  -- La cible de la clé composite des membres.
  CONSTRAINT cohortes_serie_cle UNIQUE (id, serie_id)
);

CREATE INDEX IF NOT EXISTS cohortes_annee ON cohortes (annee);

CREATE TABLE IF NOT EXISTS cohortes_classes (
  cohorte_id text NOT NULL REFERENCES cohortes(id) ON DELETE CASCADE,
  classe_id text NOT NULL REFERENCES classes(id),
  PRIMARY KEY (cohorte_id, classe_id)
);

CREATE TABLE IF NOT EXISTS cohortes_membres (
  cohorte_id text NOT NULL,
  serie_id text NOT NULL,
  personne_id text NOT NULL REFERENCES personnes(id),
  PRIMARY KEY (cohorte_id, personne_id),
  CONSTRAINT cohortes_membres_cohorte FOREIGN KEY (cohorte_id, serie_id)
    REFERENCES cohortes (id, serie_id) ON DELETE CASCADE ON UPDATE CASCADE,
  -- **La partition** : un élève, un seul groupe de la série.
  CONSTRAINT cohortes_membres_partition UNIQUE (serie_id, personne_id)
);

CREATE TABLE IF NOT EXISTS cohortes_animateurs (
  cohorte_id text NOT NULL REFERENCES cohortes(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),
  PRIMARY KEY (cohorte_id, personne_id)
);

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'cohortes', 'consulter', 'lecture'),
  ('superStaff', 'cohortes', 'ecrire',    'ecriture'),
  ('staff',      'cohortes', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
