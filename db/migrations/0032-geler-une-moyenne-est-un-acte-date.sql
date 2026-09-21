-- 0032 — Geler une moyenne est un acte, et il se date (chantier 0.04, règle 28).
--
-- **Une moyenne n'est pas une donnée de la base — jusqu'à ce qu'on la gèle.**
-- Elle se calcule dans la page, sur une grille de coefficients que le centre
-- pose (règle 27), et tant que rien n'est gelé aucune moyenne n'entre au
-- bulletin. Beaucoup de bulletins de prépa n'en portent d'ailleurs pas.
--
-- **Ce n'est pas une entorse à la règle 3.** Celle-ci interdit de *cacher* un
-- calcul, parce qu'il se périmerait en silence : une copie rouverte déplace
-- toute l'échelle, et le nombre en réserve resterait celui d'avant. Ici, on ne
-- met rien en réserve — on **arrête** des chiffres, ce qui est l'acte du
-- conseil, le même geste que la production du bulletin (règle 20). Un gel se
-- date et se signe ; un cache, non. C'est toute la différence.
--
-- **Un trimestre, obligatoirement.** Une moyenne gelée sans période ne se
-- rattache à aucun conseil et aucun bulletin ne saurait où la lire. Ce n'est
-- pas une commodité de lecture : c'est ce qui fait d'elle un chiffre arrêté
-- plutôt qu'un nombre qui traîne.
--
-- **Le gel écrase.** Une moyenne gelée deux fois ne coexiste pas avec
-- elle-même : il faudrait alors décider, à chaque lecture, laquelle compte —
-- et c'est précisément ce que le gel vient éviter.

CREATE TABLE moyennes_gelees (
  id text PRIMARY KEY,

  annee text NOT NULL,
  -- Le rang du trimestre, et non son identifiant : le bulletin parle du
  -- premier trimestre, pas d'une ligne de table.
  trimestre integer NOT NULL,

  classe_id text NOT NULL REFERENCES classes(id),
  matiere_id text NOT NULL REFERENCES matieres(id),
  personne_id text NOT NULL REFERENCES personnes(id),

  -- Sur 20, comme les notes harmonisées dont elle sort.
  valeur numeric(5, 2) NOT NULL,

  -- **Sur combien de devoirs.** Sans ce compte, une moyenne portant sur un
  -- seul DS ressemble à une moyenne de trimestre, et rien ne le dirait.
  devoirs integer NOT NULL,

  gelee_le timestamptz NOT NULL DEFAULT now(),
  -- Qui a gelé, **quand il a une fiche** : l'administration applicative n'en a
  -- pas, et la trace porte l'adresse — c'est elle qui répond du nom.
  gelee_par text REFERENCES personnes(id),

  CONSTRAINT moyennes_gelees_trimestre_valide CHECK (trimestre BETWEEN 1 AND 3),
  CONSTRAINT moyennes_gelees_sur_20 CHECK (valeur >= 0 AND valeur <= 20),
  -- Une moyenne sur zéro devoir n'est pas zéro : elle n'existe pas, et la
  -- ligne ne s'écrit pas (règle 5).
  CONSTRAINT moyennes_gelees_au_moins_un_devoir CHECK (devoirs > 0)
);

COMMENT ON TABLE moyennes_gelees IS
  'Les moyennes que le centre a arrêtées, par élève, matière et trimestre. '
  'Rien n''y entre par le calcul : une moyenne ne s''écrit ici que gelée, '
  'datée et signée (règle 28).';

-- **Une seule moyenne par élève, matière et trimestre.** C'est ce qui fait
-- que le gel écrase au lieu d'empiler.
CREATE UNIQUE INDEX moyennes_gelees_unique
  ON moyennes_gelees (annee, trimestre, classe_id, matiere_id, personne_id);

-- Ce que le bulletin vient chercher : un élève, un trimestre.
CREATE INDEX moyennes_gelees_personne ON moyennes_gelees (personne_id, annee, trimestre);
-- Ce que le conseil vient chercher : une classe, un trimestre.
CREATE INDEX moyennes_gelees_classe ON moyennes_gelees (annee, trimestre, classe_id);

-- **Geler n'est pas saisir.** Saisir écrit ce qu'un correcteur a mis sur une
-- copie ; geler arrête les chiffres d'un conseil. Les confondre donnerait le
-- second à qui n'a reçu que le premier, et l'inverse le jour où le centre
-- voudra séparer les deux.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'notes', 'geler', 'ecriture'),
  ('superStaff', 'notes', 'geler', 'ecriture'),
  ('staff',      'notes', 'geler', 'ecriture')
ON CONFLICT DO NOTHING;
