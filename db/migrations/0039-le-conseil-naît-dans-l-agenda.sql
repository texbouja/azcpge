-- 0039 — Le conseil naît dans l'agenda (chantier 0.04, lot 7, règles 15 à 17).
--
-- **Sa sélection de classes est auto-suffisante.** Un conseil se tient tantôt
-- classe par classe, tantôt sur toutes celles d'une filière : cela dépend des
-- traditions du centre, et rien de cela n'a à vivre dans le code. L'agenda
-- coche les classes, et ce choix **est** le périmètre — celui du rang comme
-- celui des grilles qu'on peut charger.
--
-- D'où l'absence de toute liste de classes ici : elle est déjà dans
-- `periodes_classes`, et la recopier donnerait deux vérités à départager.
--
-- **Trois états, et non deux** (règle 17). Un bulletin se décide en conseil de
-- classe, pas par une décision personnelle : c'est une disposition légale, et
-- elle impose l'étape intermédiaire où l'on attend les validations.
--
-- **Ce qui est clos est clos entièrement** : la clôture ne verrouille pas que
-- les chiffres, elle ferme toute édition — coefficients, appréciation globale,
-- décision de passage.

CREATE TABLE conseils (
  id text PRIMARY KEY,

  -- L'événement qui le fait naître. Un seul conseil par événement : deux
  -- obligeraient à choisir lequel fait foi.
  periode_id text NOT NULL UNIQUE REFERENCES periodes(id) ON DELETE CASCADE,
  annee text NOT NULL,
  trimestre integer NOT NULL,

  -- `delibere` | `attente_validations` | `clos`.
  etat text NOT NULL DEFAULT 'delibere',

  -- **La mesure d'exception** (règle 18). Elle ne change pas les poids des
  -- professeurs : elle ajoute cinquante points à la voix du superStaff et
  -- monte le seuil à quatre-vingt-dix. Ce n'est donc pas plus de monde qu'il
  -- faut, c'est un responsable — et il ne peut rien emporter seul.
  exception boolean NOT NULL DEFAULT false,
  exception_par text REFERENCES personnes(id),
  exception_le timestamptz,

  -- **Ce qui a manqué reste écrit** (règle 18). Un bulletin clos à 71 % ne se
  -- lit pas comme un bulletin clos à 100 %, et cela ne doit pas se deviner.
  clos_le timestamptz,
  poids_appele numeric(8, 2),
  poids_atteint numeric(8, 2),

  ouvert_le timestamptz NOT NULL DEFAULT now(),
  ouvert_par text REFERENCES personnes(id),

  CONSTRAINT conseils_etat_valide CHECK (etat IN ('delibere', 'attente_validations', 'clos')),
  CONSTRAINT conseils_trimestre_valide CHECK (trimestre BETWEEN 1 AND 3),
  -- Clos veut dire daté et chiffré ; ouvert veut dire ni l'un ni l'autre. Un
  -- état sans son décompte serait une clôture que personne ne peut relire.
  CONSTRAINT conseils_cloture_chiffree
    CHECK ((etat = 'clos' AND clos_le IS NOT NULL AND poids_appele IS NOT NULL)
        OR (etat <> 'clos' AND clos_le IS NULL))
);

COMMENT ON TABLE conseils IS
  'Le conseil de classe. Son périmètre est la sélection de classes de son '
  'événement d''agenda (règle 15) — elle n''est pas recopiée ici.';

-- **L'en-tête du conseil : ses coefficients.**
--
-- Chargés d'un barème du catalogue puis édités **ici** (règle 12) : la grille
-- d'origine ne bouge jamais, et un conseil tenu ne change plus de chiffres.
-- Rien ne référence le barème — le chargement **recopie**.
CREATE TABLE conseils_coefficients (
  id text PRIMARY KEY,
  conseil_id text NOT NULL REFERENCES conseils(id) ON DELETE CASCADE,
  matiere_id text NOT NULL REFERENCES matieres(id),
  coefficient numeric(5, 2) NOT NULL,

  CONSTRAINT conseils_coefficients_positif CHECK (coefficient > 0)
);

CREATE UNIQUE INDEX conseils_coefficients_unique ON conseils_coefficients (conseil_id, matiere_id);

COMMENT ON TABLE conseils_coefficients IS
  'La liste de l''en-tête — c''est elle qui juge (règle 14). Une matière notée '
  'qui n''y figure pas n''entre pas dans le calcul ; une matière qui y figure '
  'et que l''élève n''a pas notée fait refuser sa moyenne.';

-- **Ce que le conseil décide, élève par élève.**
CREATE TABLE conseils_eleves (
  id text PRIMARY KEY,
  conseil_id text NOT NULL REFERENCES conseils(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),

  -- L'appréciation globale du conseil — celle du document entier, distincte
  -- de celles des matières (règle 11).
  appreciation text,

  -- **Au troisième trimestre seulement** (règle 25). La classe qui se forme
  -- n'est pas toujours celle du conseil : une classe d'élite rassemble des
  -- élèves venus de plusieurs classes, et l'effectif d'arrivée s'agrège après,
  -- sans jamais bloquer un conseil qui attendrait les autres.
  decision text,
  classe_destination_id text REFERENCES classes(id),

  decide_par text REFERENCES personnes(id),
  decide_le timestamptz,

  CONSTRAINT conseils_eleves_decision_valide
    CHECK (decision IS NULL OR decision IN ('passe', 'redouble', 'reoriente')),
  -- Une destination n'a de sens que sur un passage : redoubler, c'est rester.
  CONSTRAINT conseils_eleves_destination_sur_passage
    CHECK (classe_destination_id IS NULL OR decision = 'passe')
);

CREATE UNIQUE INDEX conseils_eleves_unique ON conseils_eleves (conseil_id, personne_id);
CREATE INDEX conseils_eleves_personne ON conseils_eleves (personne_id);

-- **Qui tient le conseil.** Le professeur y entre — il valide (règle 17) et
-- lit ce qui le concerne ; l'édition des coefficients et des décisions revient
-- à la scolarité et à la direction.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'conseils', 'consulter', 'ecriture'),
  ('superStaff', 'conseils', 'consulter', 'lecture'),
  ('staff',      'conseils', 'consulter', 'lecture'),
  ('tutor',      'conseils', 'consulter', 'lecture'),

  ('admin',      'conseils', 'tenir',     'ecriture'),
  ('superStaff', 'conseils', 'tenir',     'ecriture'),
  ('staff',      'conseils', 'tenir',     'ecriture')
ON CONFLICT DO NOTHING;

INSERT INTO rbac_liens (lien, ecran, action, etendue) VALUES
  ('enseigne', 'conseils', 'consulter', 'classe')
ON CONFLICT DO NOTHING;
