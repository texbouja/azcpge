-- 0186 — Les formulaires (chantier 0.68, lot 2).
--
-- Un sondage (au Mur, *Formulaires*) et un quiz (au LMS) sont un même objet :
-- des questions (la définition, au format de SurveyJS), un public, une
-- fenêtre d'ouverture, des réponses. Les notes des quiz sont gardées ici,
-- dans le SIS, et n'entrent ni aux moyennes ni au bulletin (Sadik, 17 nov.).
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS formulaires (
  id           text PRIMARY KEY,
  nature       text NOT NULL CHECK (nature IN ('sondage', 'quiz')),
  -- Où il vit : le Mur (et sa catégorie, l'écran qui le range), ou un cours ou une activité du LMS.
  espace       text NOT NULL CHECK (espace IN ('mur', 'lms')),
  categorie    text,
  annee        text NOT NULL,
  auteur       text NOT NULL,
  titre        text NOT NULL CHECK (length(btrim(titre)) > 0),
  matiere_id   text REFERENCES matieres(id),
  definition   jsonb NOT NULL,
  version      integer NOT NULL DEFAULT 1,
  -- Anonyme : la réponse ne porte pas son auteur ; que la personne a répondu se garde à part.
  anonyme      boolean NOT NULL DEFAULT false,
  -- La réponse se reprend jusqu'à la fermeture (jamais pour un formulaire anonyme).
  modifiable   boolean NOT NULL DEFAULT true,
  -- Quand l'élève lit la correction d'un quiz.
  correction   text NOT NULL DEFAULT 'a_la_fermeture' CHECK (correction IN ('aussitot', 'a_la_fermeture', 'jamais')),
  ouvre_le     timestamptz,
  ferme_le     timestamptz,
  publie_le    timestamptz,
  retire_le    timestamptz,
  cree_le      timestamptz NOT NULL DEFAULT now(),
  modifie_le   timestamptz,
  CHECK (espace <> 'mur' OR categorie IS NOT NULL),
  CHECK (ferme_le IS NULL OR ouvre_le IS NULL OR ferme_le > ouvre_le),
  CHECK (NOT anonyme OR NOT modifiable)
);
CREATE INDEX IF NOT EXISTS formulaires_espace ON formulaires (espace, categorie, annee);
CREATE INDEX IF NOT EXISTS formulaires_auteur ON formulaires (auteur, annee);

-- Chaque version reçue par une réponse reste lisible : corriger ou relire une copie
-- se fait sur la définition qu'elle a reçue.
CREATE TABLE IF NOT EXISTS formulaires_versions (
  formulaire_id text NOT NULL REFERENCES formulaires(id) ON DELETE CASCADE,
  version       integer NOT NULL,
  definition    jsonb NOT NULL,
  posee_le      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (formulaire_id, version)
);

-- Le public : celui des annonces du Mur et des publications du LMS.
CREATE TABLE IF NOT EXISTS formulaires_classes (
  formulaire_id text NOT NULL REFERENCES formulaires(id) ON DELETE CASCADE,
  classe_id     text NOT NULL REFERENCES classes(id),
  PRIMARY KEY (formulaire_id, classe_id)
);
CREATE TABLE IF NOT EXISTS formulaires_cohortes (
  formulaire_id text NOT NULL REFERENCES formulaires(id) ON DELETE CASCADE,
  cohorte_id    text NOT NULL REFERENCES cohortes(id) ON DELETE CASCADE,
  PRIMARY KEY (formulaire_id, cohorte_id)
);
CREATE TABLE IF NOT EXISTS formulaires_personnes (
  formulaire_id text NOT NULL REFERENCES formulaires(id) ON DELETE CASCADE,
  personne_id   text NOT NULL REFERENCES personnes(id) ON DELETE CASCADE,
  PRIMARY KEY (formulaire_id, personne_id)
);

-- Les réponses. `personne_id` est nul pour un formulaire anonyme.
CREATE TABLE IF NOT EXISTS formulaires_reponses (
  id            text PRIMARY KEY,
  formulaire_id text NOT NULL REFERENCES formulaires(id) ON DELETE CASCADE,
  version       integer NOT NULL,
  personne_id   text REFERENCES personnes(id) ON DELETE CASCADE,
  donnees       jsonb NOT NULL,
  -- Un quiz : sa correction, au serveur.
  bonnes        integer,
  total         integer,
  note          numeric(5,2),
  soumise_le    timestamptz NOT NULL DEFAULT now(),
  modifiee_le   timestamptz,
  FOREIGN KEY (formulaire_id, version) REFERENCES formulaires_versions(formulaire_id, version)
);
CREATE UNIQUE INDEX IF NOT EXISTS formulaires_reponses_une ON formulaires_reponses (formulaire_id, personne_id) WHERE personne_id IS NOT NULL;

-- Qui a répondu, à part de ce qu'il a répondu : un formulaire anonyme ne se répond qu'une fois,
-- et les rappels savent qui manque.
CREATE TABLE IF NOT EXISTS formulaires_participations (
  formulaire_id text NOT NULL REFERENCES formulaires(id) ON DELETE CASCADE,
  personne_id   text NOT NULL REFERENCES personnes(id) ON DELETE CASCADE,
  repondu_le    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (formulaire_id, personne_id)
);
