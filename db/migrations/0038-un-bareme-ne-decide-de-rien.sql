-- 0038 — Un barème ne décide de rien (chantier 0.04, lot 6, règle 12).
--
-- **C'est le point qui désamorce tout le reste.** Un barème du catalogue ne
-- s'adopte pas, ne s'attache à rien, ne pèse sur aucun conseil : il sert à
-- **ne pas saisir quarante nombres à la main**. On en charge un, les
-- coefficients se déroulent dans la page du conseil, et à partir de là ce
-- sont des nombres du conseil comme les autres.
--
-- **Deux conséquences que cette table doit rendre vraies :**
--
-- 1. **la grille d'origine ne bouge jamais** — ce qu'on modifie pendant un
--    conseil se modifie là-bas, pour ce conseil ;
-- 2. **un conseil tenu ne change plus de chiffres** — corriger un barème
--    l'an prochain ne recompose pas un conseil de l'an dernier.
--
-- Elles tiennent parce que **rien ne référence un barème** : aucune clé
-- étrangère ne part d'ici vers un conseil. Le chargement **recopie**, il ne
-- relie pas. C'est volontaire, et c'est l'inverse de ce qu'un schéma
-- normalisé suggérerait.
--
-- **La liste s'augmente autant qu'elle se corrige.** Un barème de concours n'a
-- aucune raison de couvrir tout ce que le centre enseigne : telle matière n'y
-- figure jamais, telle langue n'y figure que sous certaines formes. Ajouter
-- une matière est donc une opération de premier rang, pas un rattrapage.

CREATE TABLE baremes (
  id text PRIMARY KEY,

  -- L'école qui le publie, et la filière qu'il concerne. « Sur mesure » se
  -- range sous une école vide : ce n'est pas une école, c'est le centre.
  ecole text,
  filiere text NOT NULL,

  libelle text NOT NULL,

  -- **D'où il vient.** Un coefficient sans source ne se vérifie pas, et un
  -- barème qu'on ne peut pas vérifier ne vaut pas mieux qu'un nombre inventé.
  source text,

  -- **Vrai tant que personne ne l'a confronté à la publication officielle.**
  -- Un barème relevé par l'application n'est pas un barème vérifié, et
  -- laisser croire l'inverse serait le plus sûr moyen de produire une moyenne
  -- générale fausse sur un document officiel.
  a_verifier boolean NOT NULL DEFAULT true,

  cree_le timestamptz NOT NULL DEFAULT now(),
  cree_par text REFERENCES personnes(id),

  CONSTRAINT baremes_filiere_valide CHECK (filiere IN ('MP', 'ECS')),
  CONSTRAINT baremes_libelle_non_vide CHECK (length(btrim(libelle)) > 0)
);

COMMENT ON TABLE baremes IS
  'Le catalogue des coefficients publiés. Il ne décide de rien : on en charge '
  'un pour ne pas saisir quarante nombres à la main (règle 12). Rien ne le '
  'référence — le chargement recopie, il ne relie pas.';

CREATE UNIQUE INDEX baremes_unique ON baremes (filiere, coalesce(ecole, ''), libelle);
CREATE INDEX baremes_filiere ON baremes (filiere, ecole);

CREATE TABLE baremes_lignes (
  id text PRIMARY KEY,
  bareme_id text NOT NULL REFERENCES baremes(id) ON DELETE CASCADE,
  matiere_id text NOT NULL REFERENCES matieres(id),

  coefficient numeric(5, 2) NOT NULL,

  -- Ce que l'école appelle cette épreuve, quand son nom diffère du nôtre.
  -- C'est ce qui permet de relire la transcription sans rouvrir la brochure.
  intitule_source text,

  CONSTRAINT baremes_lignes_coefficient_positif CHECK (coefficient > 0)
);

COMMENT ON COLUMN baremes_lignes.intitule_source IS
  'Le nom de l''épreuve chez l''école, quand il diffère du nôtre. Sans lui, '
  'une transcription ne se relit pas.';

-- Une matière ne pèse qu'une fois par barème : deux lignes obligeraient à
-- décider laquelle compte.
CREATE UNIQUE INDEX baremes_lignes_unique ON baremes_lignes (bareme_id, matiere_id);

-- **Qui tient le catalogue.** Ce n'est pas un écran de professeur : un barème
-- ne se commente pas, il se relève. La direction et la scolarité le tiennent ;
-- le conseil s'en sert (lot 7).
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'baremes', 'consulter', 'ecriture'),
  ('superStaff', 'baremes', 'consulter', 'lecture'),
  ('staff',      'baremes', 'consulter', 'lecture'),

  ('admin',      'baremes', 'ecrire',    'ecriture'),
  ('superStaff', 'baremes', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
