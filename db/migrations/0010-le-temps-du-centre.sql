-- 0010 — Le temps du centre : ce qui se répète, ce qui dure, ce qu'on constate.
--
-- Reprise du temporel de cpgesis (chantier 0.03). Trois objets, et une règle
-- qui les traverse : **les heures sont murales** — l'horloge du couloir,
-- jamais un instant. Une heure qui porterait un fuseau décalerait tout le
-- trimestre au retour du Maroc au GMT.
--
-- Deux écarts assumés avec la forme d'origine, et ils vont dans le même sens :
--
-- 1. **La matière est une clé, pas du texte** — la liste du centre existe
--    depuis 0.02.4, et un vocabulaire ouvert dérive dès qu'on le saisit.
-- 2. **Ni la règle ni la séance ne nomment le professeur.** Il se déduit de la
--    classe et de la matière, la base tenant depuis 0009 qu'il n'y en a qu'un.
--    Le nommer ici serait une troisième vérité, qui divergerait des deux
--    autres le jour d'un changement de charge.

-- **La règle** — ce qui se répète. Cent trente-trois d'entre elles engendrent
-- l'année du centre.
CREATE TABLE IF NOT EXISTS regles_seance (
  id          text PRIMARY KEY,
  annee       text NOT NULL,
  classe_id   text NOT NULL REFERENCES classes (id),
  -- `G1` | `G2`, ou vide quand la règle vaut pour la classe entière.
  groupe_id   text,
  type        text NOT NULL,
  matiere_id  text NOT NULL REFERENCES matieres (id),
  salle       text,
  -- Le premier jour, et les heures murales.
  debut_le    date NOT NULL,
  heure_debut text NOT NULL,
  heure_fin   text NOT NULL,
  -- RFC 5545, telle quelle : `FREQ=WEEKLY;BYDAY=TU;UNTIL=…`. On ne réinvente
  -- pas une grammaire de récurrence : celle-ci est déjà celle des calendriers
  -- vers lesquels ces séances partiront.
  rrule       text NOT NULL,
  -- Les dates retirées de la série — vacances, jour férié —, séparées par des
  -- virgules. Vide quand il n'y en a aucune.
  exdates     text
);

ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_type_valide;
ALTER TABLE regles_seance ADD CONSTRAINT regles_type_valide
  CHECK (type IN ('cours', 'tp', 'preparation'));

ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_groupe_valide;
ALTER TABLE regles_seance ADD CONSTRAINT regles_groupe_valide
  CHECK (groupe_id IS NULL OR groupe_id IN ('G1', 'G2'));

CREATE INDEX IF NOT EXISTS regles_classe ON regles_seance (classe_id, annee);

-- **La période** — ce qui a une durée mais pas de récurrence : un trimestre,
-- des vacances, un concours blanc sur trois jours, un conseil.
--
-- Deux états, et la différence se voit. *Planifiée* : elle n'existe que dans
-- l'agenda. *Intégrée* : ses séances sont dans les emplois du temps et les
-- feuilles d'appel. **L'intégration est un acte, pas un effet de bord** — on
-- ne publie pas en enregistrant un formulaire, parce que publier fait sonner
-- deux cents téléphones.
CREATE TABLE IF NOT EXISTS periodes (
  id          text PRIMARY KEY,
  annee       text NOT NULL,
  libelle     text NOT NULL,
  type        text NOT NULL,
  debut_le    date NOT NULL,
  fin_le      date NOT NULL,
  heure_debut text NOT NULL,
  heure_fin   text NOT NULL,
  etat        text NOT NULL DEFAULT 'planifiee',
  integree_le timestamptz,
  CONSTRAINT periodes_ordre CHECK (fin_le >= debut_le)
);

-- Le vocabulaire est celui que l'écran propose, non celui que le centre a eu
-- le temps d'employer : il n'a posé que des trimestres, mais un agenda qui ne
-- saurait dire « concours blanc » ne servirait à rien.
ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_type_valide;
ALTER TABLE periodes ADD CONSTRAINT periodes_type_valide
  CHECK (type IN ('trimestre', 'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours'));

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_etat_valide;
ALTER TABLE periodes ADD CONSTRAINT periodes_etat_valide
  CHECK (etat IN ('planifiee', 'integree'));

CREATE TABLE IF NOT EXISTS periodes_classes (
  periode_id text NOT NULL REFERENCES periodes (id) ON DELETE CASCADE,
  classe_id  text NOT NULL REFERENCES classes (id),
  PRIMARY KEY (periode_id, classe_id)
);

-- **La séance** — ce qui a lieu. Elle sait d'où elle vient : d'une règle qui
-- se répète, ou d'une période qu'on a fait descendre. Retirer l'une retire ce
-- qu'elle a posé, et rien d'autre.
CREATE TABLE IF NOT EXISTS seances (
  id          text PRIMARY KEY,
  type        text NOT NULL,
  annee       text NOT NULL,
  classe_id   text NOT NULL REFERENCES classes (id),
  groupe_id   text,
  matiere_id  text REFERENCES matieres (id),
  -- Les heures murales, de nouveau : `timestamp` sans fuseau.
  debut       timestamp NOT NULL,
  fin         timestamp NOT NULL,
  salle       text,
  regle_id    text REFERENCES regles_seance (id) ON DELETE CASCADE,
  periode_id  text REFERENCES periodes (id) ON DELETE CASCADE,
  -- Détachée : la séance a été reprise à la main et ne suit plus sa règle.
  -- Régénérer la règle ne la touche pas.
  detachee    boolean NOT NULL DEFAULT false,
  /**
   * **Le remplaçant, quand il y en a un.** Vide dans le cas ordinaire, qui
   * veut dire « celui que l'affectation désigne ». Le renseigner nomme une
   * exception — un collègue qui assure une séance — sans recopier la charge
   * habituelle, qui n'a qu'un seul endroit où se dire.
   */
  remplacant_id text REFERENCES personnes (id),
  CONSTRAINT seances_ordre CHECK (fin > debut),
  -- Une séance vient de quelque part : d'une règle, ou d'une période.
  CONSTRAINT seances_origine CHECK (regle_id IS NOT NULL OR periode_id IS NOT NULL)
);

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances ADD CONSTRAINT seances_type_valide
  CHECK (type IN ('cours', 'tp', 'preparation'));

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_groupe_valide;
ALTER TABLE seances ADD CONSTRAINT seances_groupe_valide
  CHECK (groupe_id IS NULL OR groupe_id IN ('G1', 'G2'));

CREATE INDEX IF NOT EXISTS seances_classe_debut ON seances (classe_id, debut);
CREATE INDEX IF NOT EXISTS seances_regle ON seances (regle_id);
CREATE INDEX IF NOT EXISTS seances_periode ON seances (periode_id);

-- **La présence** — ce qu'on constate, puis ce qu'on justifie. Deux gestes,
-- deux moments, deux personnes possibles : celui qui fait l'appel n'est pas
-- forcément celui qui reçoit le mot d'excuse.
CREATE TABLE IF NOT EXISTS presences (
  id            text PRIMARY KEY,
  seance_id     text NOT NULL REFERENCES seances (id) ON DELETE CASCADE,
  personne_id   text NOT NULL REFERENCES personnes (id),
  presence      text NOT NULL,
  constatee_par text REFERENCES personnes (id),
  constatee_le  timestamptz NOT NULL DEFAULT now(),
  etat          text NOT NULL DEFAULT 'constatee',
  justifiee_par text REFERENCES personnes (id),
  justifiee_le  timestamptz,
  motif         text
);

ALTER TABLE presences DROP CONSTRAINT IF EXISTS presences_presence_valide;
ALTER TABLE presences ADD CONSTRAINT presences_presence_valide
  CHECK (presence IN ('present', 'absent'));

ALTER TABLE presences DROP CONSTRAINT IF EXISTS presences_etat_valide;
ALTER TABLE presences ADD CONSTRAINT presences_etat_valide
  CHECK (etat IN ('constatee', 'justifiee'));

-- Une personne est présente ou absente à une séance, une fois.
CREATE UNIQUE INDEX IF NOT EXISTS presences_seance_personne ON presences (seance_id, personne_id);
CREATE INDEX IF NOT EXISTS presences_personne ON presences (personne_id);
