-- 0139 — Le TIPE (chantier 0.90, lot 2).
--
-- **Deux matières encadrent** (Sadik, 23 oct.) : les mathématiques et la
-- physique. Elles le portent elles-mêmes ; les encadrants par défaut d'une
-- classe s'en lisent dans les affectations, sans rien recopier.
--
-- **Une séance de la classe, sans matière**, posée par une règle : tous les
-- encadrants de la classe y sont. La règle perd donc l'obligation d'une
-- matière, pour cette nature seule.
--
-- **Une échéance est une période de l'Agenda** de nature `tipe`, qui ne
-- descend pas en séances ; elle est du concours ou du centre.
--
-- **L'encadrement** lie un élève à un encadrant, d'une personne à une
-- personne : la matière de l'élève est celle de l'encadrant qui l'a coché.
-- Aucune cohorte (journal 0.90, chemin écarté).
--
-- **Additive** (des valeurs, des tables, une obligation levée), passée avant
-- la bascule qui l'emploie : le code en ligne n'écrit que ce qu'il connaît.

ALTER TABLE matieres ADD COLUMN IF NOT EXISTS tipe boolean NOT NULL DEFAULT false;
UPDATE matieres SET tipe = true WHERE id IN ('mathematiques', 'physique');

ALTER TABLE regles_seance ALTER COLUMN matiere_id DROP NOT NULL;
ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_matiere_valide;
ALTER TABLE regles_seance ADD CONSTRAINT regles_matiere_valide
  CHECK ((matiere_id IS NULL) = (type = 'tipe'));
ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_type_valide;
ALTER TABLE regles_seance ADD CONSTRAINT regles_type_valide
  CHECK (type IN ('cours', 'td', 'tp', 'preparation', 'tipe'));

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances ADD CONSTRAINT seances_type_valide
  CHECK (type IN (
    'cours', 'td', 'tp', 'preparation', 'tipe',
    'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours',
    'colle', 'simulation'
  ));

ALTER TABLE periodes ADD COLUMN IF NOT EXISTS sorte text;
ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_type_valide;
ALTER TABLE periodes ADD CONSTRAINT periodes_type_valide
  CHECK (type IN ('trimestre', 'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours', 'colloscope', 'colle', 'tipe'));
ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_tipe_ne_descend_pas;
ALTER TABLE periodes ADD CONSTRAINT periodes_tipe_ne_descend_pas
  CHECK (type <> 'tipe' OR etat = 'planifiee');
-- La sorte d'une échéance : celles du concours (le portail SCEI) et celles
-- que le centre ajoute. Elle n'a de sens que pour le TIPE.
ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_sorte_valide;
ALTER TABLE periodes ADD CONSTRAINT periodes_sorte_valide
  CHECK ((type = 'tipe') = (sorte IS NOT NULL) AND (sorte IS NULL OR sorte IN ('concours', 'centre')));

-- **Les encadrants ajoutés** par la direction, au-delà des professeurs de
-- Maths et de Physique de chaque classe, qui le sont d'office.
CREATE TABLE IF NOT EXISTS tipe_encadrants (
  annee       text NOT NULL,
  personne_id text NOT NULL REFERENCES personnes (id),
  matiere_id  text NOT NULL REFERENCES matieres (id),
  ajoute_par  text NOT NULL,
  ajoute_le   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (annee, personne_id, matiere_id)
);

-- **Le sujet de l'élève** : son titre, qu'il écrit, et son encadrement, que
-- la direction pose. Un élève, un sujet par année ; un encadrant, un seul.
CREATE TABLE IF NOT EXISTS tipe_sujets (
  annee        text NOT NULL,
  eleve_id     text NOT NULL REFERENCES personnes (id),
  titre        text,
  titre_le     timestamptz,
  encadrant_id text REFERENCES personnes (id),
  matiere_id   text REFERENCES matieres (id),
  encadre_par  text,
  encadre_le   timestamptz,
  PRIMARY KEY (annee, eleve_id),
  CONSTRAINT tipe_sujets_encadrement CHECK ((encadrant_id IS NULL) = (matiere_id IS NULL))
);
CREATE INDEX IF NOT EXISTS tipe_sujets_encadrant ON tipe_sujets (annee, encadrant_id);

-- **La demande de changement de matière** : l'élève la fait, la direction
-- la tranche. Une seule ouverte à la fois.
CREATE TABLE IF NOT EXISTS tipe_demandes (
  id           text PRIMARY KEY,
  annee        text NOT NULL,
  eleve_id     text NOT NULL REFERENCES personnes (id),
  matiere_id   text NOT NULL REFERENCES matieres (id),
  demandee_le  timestamptz NOT NULL DEFAULT now(),
  issue        text,
  tranchee_par text,
  tranchee_le  timestamptz,
  CONSTRAINT tipe_demandes_issue CHECK (issue IS NULL OR issue IN ('acceptee', 'refusee')),
  CONSTRAINT tipe_demandes_tranchee CHECK ((issue IS NULL) = (tranchee_le IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS tipe_demandes_une_ouverte ON tipe_demandes (annee, eleve_id) WHERE issue IS NULL;

-- **Les pièces que le socle a attachées** à la carte de l'élève : le fichier
-- vit dans son dossier du Drive du centre (plan § 4), la ligne dit qu'il a
-- été déposé par la carte. Quiconque atteint le compte `lms` peut écrire à
-- l'aveugle dans le dossier (0.21) : la carte ne montre que ces lignes.
CREATE TABLE IF NOT EXISTS tipe_pieces (
  id         text PRIMARY KEY,
  annee      text NOT NULL,
  eleve_id   text NOT NULL REFERENCES personnes (id),
  noeud      text NOT NULL,
  nom        text NOT NULL,
  type       text,
  taille     bigint,
  deposee_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tipe_pieces_eleve ON tipe_pieces (annee, eleve_id);

-- **Les feuilles d'appel d'une séance TIPE** : une par encadrant, et une
-- pour les élèves sans encadrant (`sans`). Chacune se valide à part ; le
-- rappel d'appel (0.04.2) suit chacune.
CREATE TABLE IF NOT EXISTS tipe_feuilles (
  seance_id       text NOT NULL REFERENCES seances (id) ON DELETE CASCADE,
  feuille         text NOT NULL,
  appel_le        timestamptz,
  appel_par       text REFERENCES personnes (id),
  rappel_appel_le timestamptz,
  PRIMARY KEY (seance_id, feuille)
);
