-- 0047 — Le socle du LMS (chantier 0.20, lot 3).
--
-- **Ce que le LMS garde, et ce qu'il laisse à Files.** Les pièces vivent dans
-- le compte de ressource `lms` de Stalwart, rangées par le LMS
-- (`<professeur>/<matière>/<catégorie>/<publication>`, plan 0.20 § 8). La
-- base garde la publication — sa catégorie, son titre, ce que l'auteur a
-- écrit, à qui elle s'adresse — et **la référence** de chaque pièce. Le nom,
-- la taille et le type d'une pièce se lisent dans Files au moment d'afficher :
-- les recopier ici les ferait diverger au premier renommage.
--
-- **Deux temps, jamais confondus** (`db/schema/colonnes.ts`) : l'heure à
-- laquelle une publication est programmée est une **heure murale** — « le
-- corrigé à 12 h, à la fin du DS », celle de l'horloge du couloir ; le moment
-- où elle est devenue visible est un **instant**, qui se relit dans l'ordre.
--
-- **Additive.** Aucune table existante ne change : le code qui tolère son
-- absence part d'abord, le module reste éteint, puis on migre.

CREATE TABLE lms_categories (
  id text PRIMARY KEY,
  nom text NOT NULL,
  rang integer NOT NULL,
  CONSTRAINT lms_categories_rang UNIQUE (rang)
);

-- L'ordre du draft 0.20, complété de DS et DL (Sadik, 23 sept.). `admin` en
-- tient la liste ensuite.
INSERT INTO lms_categories (id, nom, rang) VALUES
  ('cours',     'Cours',              1),
  ('exercices', 'Exercices',          2),
  ('ds',        'DS',                 3),
  ('dl',        'DL',                 4),
  ('synthese',  'Sujets de synthèse', 5),
  ('concours',  'Sujets de concours', 6)
ON CONFLICT DO NOTHING;

CREATE TABLE lms_publications (
  id text PRIMARY KEY,

  -- **L'adresse du centre de l'auteur**, et non une fiche : l'administration
  -- applicative n'en a pas, et c'est l'adresse qui répond du geste.
  auteur text NOT NULL,

  annee text NOT NULL,
  matiere_id text NOT NULL REFERENCES matieres(id),
  categorie_id text NOT NULL REFERENCES lms_categories(id),

  titre text NOT NULL,
  -- Ce que l'auteur a écrit, en texte brut — ni balisage, ni chaîne traduite.
  description text,

  -- Où la publication a été préparée : `null` pour le dossier du professeur,
  -- le nom de l'espace commun sinon (`maths-mpsi`, `profs`).
  espace text,

  -- Le dossier de la publication dans le compte `lms` — l'identifiant du
  -- FileNode, posé quand le dossier existe.
  dossier text,

  programmee_pour timestamp without time zone,
  -- Vide tant que la publication n'est pas visible : c'est ce vide, et non une
  -- colonne d'état, qui dit « pas encore ».
  publiee_le timestamptz,

  creee_le timestamptz NOT NULL DEFAULT now(),
  modifiee_le timestamptz,
  retiree_le timestamptz,

  CONSTRAINT lms_publications_titre CHECK (length(trim(titre)) > 0)
);

CREATE INDEX lms_publications_auteur ON lms_publications (auteur, annee);
CREATE INDEX lms_publications_matiere ON lms_publications (matiere_id, annee);

-- **À qui elle s'adresse** : un ou plusieurs cours de l'auteur, même matière,
-- même année. Le cours est l'affectation — la classe suffit, la matière est
-- celle de la publication.
CREATE TABLE lms_publications_classes (
  publication_id text NOT NULL REFERENCES lms_publications(id) ON DELETE CASCADE,
  classe_id text NOT NULL REFERENCES classes(id),
  PRIMARY KEY (publication_id, classe_id)
);

CREATE INDEX lms_publications_classes_classe ON lms_publications_classes (classe_id);

CREATE TABLE lms_pieces (
  id text PRIMARY KEY,
  publication_id text NOT NULL REFERENCES lms_publications(id) ON DELETE CASCADE,
  -- Le FileNode de la pièce dans le compte `lms`. Rien d'autre : son nom se lit
  -- dans Files.
  noeud text NOT NULL,
  rang integer NOT NULL DEFAULT 0,
  -- Une pièce peut avoir son heure à elle : l'énoncé à 8 h, le corrigé à 12 h.
  programmee_pour timestamp without time zone,
  publiee_le timestamptz
);

CREATE INDEX lms_pieces_publication ON lms_pieces (publication_id, rang);

-- **Les droits qu'un auteur accorde** au-delà des promotions visées : la
-- lecture à une personne, l'écriture à un collègue.
CREATE TABLE lms_droits (
  publication_id text NOT NULL REFERENCES lms_publications(id) ON DELETE CASCADE,
  adresse text NOT NULL,
  acces text NOT NULL,
  PRIMARY KEY (publication_id, adresse),
  CONSTRAINT lms_droits_acces CHECK (acces IN ('lecture', 'ecriture'))
);

-- **Le repère « nouveau »** : la dernière visite d'un élève à un cours, et rien
-- d'autre. Ni le professeur ni la direction ne la lisent (plan 0.20, § 7).
CREATE TABLE lms_visites (
  adresse text NOT NULL,
  classe_id text NOT NULL REFERENCES classes(id),
  matiere_id text NOT NULL REFERENCES matieres(id),
  vue_le timestamptz NOT NULL,
  PRIMARY KEY (adresse, classe_id, matiere_id)
);

-- **Le RBAC d'écran du LMS** (plan 0.20, § 5). `staff` n'y figure pas : sans
-- ligne, pas d'entrée. Ce que chacun voit à l'intérieur se calcule sur la
-- portée ; `consulter_tout` est ce qui ouvre toutes les classes, à la
-- direction et à l'administration.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve',      'lms', 'consulter',      'lecture'),
  ('tutor',      'lms', 'consulter',      'lecture'),
  ('tutor',      'lms', 'publier',        'ecriture'),
  ('superStaff', 'lms', 'consulter',      'lecture'),
  ('superStaff', 'lms', 'consulter_tout', 'lecture'),
  ('admin',      'lms', 'consulter',      'ecriture'),
  ('admin',      'lms', 'consulter_tout', 'ecriture'),
  ('admin',      'lms', 'administrer',    'ecriture')
ON CONFLICT DO NOTHING;
