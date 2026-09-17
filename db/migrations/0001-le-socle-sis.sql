-- 0001 — Le socle SIS : les personnes, la scolarité, l'annuaire des écrans,
-- les attributs métier, les traces et les paramètres.
--
-- Écrite à la main, et relue comme du code. Une migration engendrée se lit mal
-- et se relit moins : elle touche des données qui ne se refont pas.
--
-- **Entièrement additive** — aucun DROP, aucun ALTER destructeur. Rien
-- n'interdit qu'une base porte déjà quelque chose, et une première migration
-- n'a pas d'excuse pour être l'exception.
--
-- Elle ne reprend de cpgesis que le non-temporel éprouvé : le temporel
-- (séances, règles, périodes), le courtier et son `sub`, et les trois matrices
-- RBAC du domaine restent dehors.

-- **La personne.** `email` est l'adresse du centre : l'identité, et la clé de
-- liaison avec le compte Stalwart — constatée, jamais recopiée.
CREATE TABLE IF NOT EXISTS personnes (
  id               text PRIMARY KEY,
  email            text NOT NULL,
  mail_secondaire  text,
  prenom           text NOT NULL,
  nom              text NOT NULL,
  statut           text NOT NULL DEFAULT 'candidat',
  etat_invitation  text NOT NULL DEFAULT 'jamaisInvitee',
  invitee_le       timestamptz,
  entree_le        timestamptz,
  cree_le          timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS personnes_email ON personnes (email);
CREATE INDEX IF NOT EXISTS personnes_statut ON personnes (statut);

-- Une liste fermée plutôt qu'une convention : un import ne doit pas pouvoir
-- inventer un statut ou un état d'invitation que le reste du code ignore.
ALTER TABLE personnes DROP CONSTRAINT IF EXISTS personnes_statut_valide;
ALTER TABLE personnes ADD CONSTRAINT personnes_statut_valide
  CHECK (statut IN ('candidat', 'eleve', 'ancien'));
ALTER TABLE personnes DROP CONSTRAINT IF EXISTS personnes_etat_invitation;
ALTER TABLE personnes ADD CONSTRAINT personnes_etat_invitation
  CHECK (etat_invitation IN ('jamaisInvitee', 'invitee', 'entree'));

CREATE TABLE IF NOT EXISTS classes (
  id              text PRIMARY KEY,
  nom             text NOT NULL,
  niveau          text NOT NULL,
  annee_de_cycle  integer NOT NULL,
  annee           text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS classes_annee_nom ON classes (annee, nom);

-- **L'inscription** : une personne, une année, une classe.
CREATE TABLE IF NOT EXISTS inscriptions (
  id              text PRIMARY KEY,
  personne_id     text NOT NULL REFERENCES personnes (id),
  classe_id       text NOT NULL REFERENCES classes (id),
  annee           text NOT NULL,
  annee_de_cycle  integer NOT NULL,
  rang_concours   text,
  groupe_tp       text
);

CREATE UNIQUE INDEX IF NOT EXISTS inscriptions_personne_annee
  ON inscriptions (personne_id, annee);
CREATE INDEX IF NOT EXISTS inscriptions_classe ON inscriptions (classe_id, annee);

-- `3/2`, `5/2`, `7/2` — et **jamais « redoublement »** : le mot nomme un échec
-- là où il s'agit le plus souvent d'un choix de présentation.
ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_rang_concours;
ALTER TABLE inscriptions ADD CONSTRAINT inscriptions_rang_concours
  CHECK (rang_concours IS NULL OR rang_concours IN ('3/2', '5/2', '7/2'));

-- `G1`, `G2` — stocké, jamais recalculé à la lecture.
ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_groupe_tp;
ALTER TABLE inscriptions ADD CONSTRAINT inscriptions_groupe_tp
  CHECK (groupe_tp IS NULL OR groupe_tp IN ('G1', 'G2'));

-- **L'affectation** : ce qu'un professeur a en charge, et ce qui donnera sa
-- portée à un `tutor` (0.03). Une portée qui vivrait dans un jeton serait une
-- portée que le SIS ne peut plus corriger.
CREATE TABLE IF NOT EXISTS affectations (
  id           text PRIMARY KEY,
  personne_id  text NOT NULL REFERENCES personnes (id),
  classe_id    text NOT NULL REFERENCES classes (id),
  matiere      text NOT NULL,
  annee        text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS affectations_unique
  ON affectations (personne_id, classe_id, matiere, annee);
CREATE INDEX IF NOT EXISTS affectations_personne ON affectations (personne_id, annee);

-- **Les attributs métier.** L'annuaire Stalwart ne porte aucun champ
-- extensible : téléphone, adresse, moyenne du bac vivent ici, et ne servent
-- qu'au SIS.
CREATE TABLE IF NOT EXISTS attributs_definitions (
  id        text PRIMARY KEY,
  nom       text NOT NULL,
  libelle   text NOT NULL,
  type      text NOT NULL DEFAULT 'texte',
  cree_le   timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS attributs_definitions_nom
  ON attributs_definitions (nom);

ALTER TABLE attributs_definitions DROP CONSTRAINT IF EXISTS attributs_definitions_type;
ALTER TABLE attributs_definitions ADD CONSTRAINT attributs_definitions_type
  CHECK (type IN ('texte', 'nombre', 'date'));

CREATE TABLE IF NOT EXISTS attributs_valeurs (
  personne_id    text NOT NULL REFERENCES personnes (id),
  definition_id  text NOT NULL REFERENCES attributs_definitions (id) ON DELETE CASCADE,
  valeur         text NOT NULL,
  PRIMARY KEY (personne_id, definition_id)
);

-- **Le RBAC d'écran.** Deux plans de droits alignés par le nom du rôle, jamais
-- l'un recopiant l'autre : ce que le compte peut dans Stalwart = permissions du
-- rôle ; ce que l'application montre = cette table. L'absence de ligne vaut
-- refus — liste blanche.
CREATE TABLE IF NOT EXISTS rbac_ecrans (
  role    text NOT NULL,
  ecran   text NOT NULL,
  action  text NOT NULL,
  acces   text NOT NULL,
  PRIMARY KEY (role, ecran, action)
);

ALTER TABLE rbac_ecrans DROP CONSTRAINT IF EXISTS rbac_ecrans_acces;
ALTER TABLE rbac_ecrans ADD CONSTRAINT rbac_ecrans_acces
  CHECK (acces IN ('aucun', 'lecture', 'ecriture'));

-- Seed du périmètre 0.02. `admin` a tous les droits sur l'applicatif, jusque
-- dans le RBAC d'écran. `fiche` est en lecture : « Ma fiche » ne s'édite pas,
-- l'édition des personnes passe par l'écran Inscriptions (formulaire).
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve',      'fiche',        'consulter', 'lecture'),
  ('tutor',      'fiche',        'consulter', 'lecture'),
  ('staff',      'fiche',        'consulter', 'lecture'),
  ('superStaff', 'fiche',        'consulter', 'lecture'),
  ('staff',      'inscriptions', 'consulter', 'lecture'),
  ('superStaff', 'inscriptions', 'consulter', 'lecture'),
  ('superStaff', 'inscriptions', 'ecrire',    'ecriture'),
  ('superStaff', 'import',       'consulter', 'lecture'),
  ('superStaff', 'import',       'ecrire',    'ecriture'),
  ('admin',      'fiche',        'consulter', 'ecriture'),
  ('admin',      'fiche',        'ecrire',    'ecriture'),
  ('admin',      'inscriptions', 'consulter', 'ecriture'),
  ('admin',      'inscriptions', 'ecrire',    'ecriture'),
  ('admin',      'import',       'consulter', 'ecriture'),
  ('admin',      'import',       'ecrire',    'ecriture')
ON CONFLICT (role, ecran, action) DO NOTHING;

-- La liste préétablie en développement ; `superStaff` en ajoutera d'autres.
INSERT INTO attributs_definitions (id, nom, libelle, type) VALUES
  ('telephone',   'telephone',   'Téléphone',       'texte'),
  ('adresse',     'adresse',     'Adresse',         'texte'),
  ('moyenne_bac', 'moyenne_bac', 'Moyenne du bac',  'nombre')
ON CONFLICT (nom) DO NOTHING;

-- **Les trimestres** — les trois bornes du centre, en heure murale.
CREATE TABLE IF NOT EXISTS trimestres (
  id     text PRIMARY KEY,
  annee  text NOT NULL,
  rang   integer NOT NULL,
  debut  timestamp NOT NULL,
  fin    timestamp NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS trimestres_annee_rang ON trimestres (annee, rang);

-- **La trace, en ajout seul — et la base le tient.**
--
-- Un déclencheur, pas un `REVOKE` : le propriétaire d'une table passe outre, et
-- l'application se connecte en propriétaire. Le déclencheur vaut pour tout le
-- monde, y compris pour le code pressé qui voudrait « corriger » une ligne.
CREATE TABLE IF NOT EXISTS traces (
  id        text PRIMARY KEY,
  quand     timestamptz NOT NULL DEFAULT now(),
  sujet_id  text,
  role      text NOT NULL,
  genre     text NOT NULL,
  objet     text NOT NULL,
  objet_id  text,
  detail    text
);

CREATE INDEX IF NOT EXISTS traces_quand ON traces (quand);
CREATE INDEX IF NOT EXISTS traces_sujet ON traces (sujet_id, quand);
CREATE INDEX IF NOT EXISTS traces_objet ON traces (objet, objet_id);

ALTER TABLE traces DROP CONSTRAINT IF EXISTS traces_genre;
ALTER TABLE traces ADD CONSTRAINT traces_genre
  CHECK (genre IN ('ecriture', 'consultation', 'refus'));

CREATE OR REPLACE FUNCTION traces_ajout_seul() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'traces : ajout seul — une trace ne se modifie ni ne s''efface';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS traces_ajout_seul ON traces;
CREATE TRIGGER traces_ajout_seul
  BEFORE UPDATE OR DELETE ON traces
  FOR EACH ROW EXECUTE FUNCTION traces_ajout_seul();

-- **Les paramètres d'exploitation** — une clé plate. `fuseau` est une propriété
-- du centre, pas du code.
CREATE TABLE IF NOT EXISTS parametres (
  cle         text PRIMARY KEY,
  valeur      text NOT NULL,
  modifie_le  timestamptz NOT NULL DEFAULT now(),
  modifie_par text
);

INSERT INTO parametres (cle, valeur) VALUES ('fuseau', 'Africa/Casablanca')
ON CONFLICT (cle) DO NOTHING;