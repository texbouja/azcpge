-- 0037 — Le professeur garde la plume sur l'appréciation (chantier 0.04,
-- lot 5, règle 24).
--
-- **C'est l'exact pendant de la règle 1** : il perd la plume sur les notes, il
-- la garde sur le commentaire. Les deux s'écrivent dans la même position — un
-- champ modifiable posé à côté de chiffres qui ne le sont pas.
--
-- **Il y en a deux, et elles ne se confondent pas** :
--
-- | | quand | ce qu'elle porte |
-- | --- | --- | --- |
-- | de trimestre | une fois par trimestre et par matière | la sixième colonne du bulletin |
-- | de devoir | DS par DS | des conseils qu'un élève peut suivre pendant qu'il s'en souvient |
--
-- **Deux tables plutôt qu'une à discriminant.** Une seule table exigerait un
-- `portee = 'trimestre' | 'devoir'` et deux colonnes nulles l'une pour
-- l'autre — et chaque lecture aurait à trancher laquelle compte. Elles n'ont
-- pas la même clé : l'une se tient par (trimestre, matière), l'autre par
-- devoir. Deux objets, deux tables, deux index uniques qui tiennent.
--
-- **Le texte est du texte.** Pas de balisage, pas de chaîne traduite, pas de
-- valeur recopiée : une colonne de contenu stocke ce que l'auteur a écrit, et
-- rien d'autre.

CREATE TABLE appreciations_de_trimestre (
  id text PRIMARY KEY,

  annee text NOT NULL,
  -- Le rang, et non l'identifiant : le bulletin parle du premier trimestre,
  -- pas d'une ligne de table.
  trimestre integer NOT NULL,
  classe_id text NOT NULL REFERENCES classes(id),
  matiere_id text NOT NULL REFERENCES matieres(id),
  personne_id text NOT NULL REFERENCES personnes(id),

  texte text NOT NULL,

  -- Qui l'a écrite, **quand il a une fiche**. La responsabilité nominative
  -- est dans `traces`, qui porte l'adresse et répond donc aussi pour les
  -- comptes sans fiche.
  ecrite_par text REFERENCES personnes(id),
  ecrite_le timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT appreciations_trimestre_valide CHECK (trimestre BETWEEN 1 AND 3),
  -- Une appréciation vide n'est pas une appréciation : effacer le champ
  -- retire la ligne, comme effacer une note retire la sienne (règle 9).
  CONSTRAINT appreciations_trimestre_non_vide CHECK (length(btrim(texte)) > 0)
);

COMMENT ON TABLE appreciations_de_trimestre IS
  'La sixième colonne du bulletin : ce que le professeur écrit sur un élève '
  'dans sa matière, pour un trimestre. Lui seul l''écrit (règle 24).';

CREATE UNIQUE INDEX appreciations_de_trimestre_unique
  ON appreciations_de_trimestre (annee, trimestre, classe_id, matiere_id, personne_id);

-- Ce que le bulletin vient chercher : un élève, un trimestre.
CREATE INDEX appreciations_de_trimestre_personne
  ON appreciations_de_trimestre (personne_id, annee, trimestre);

CREATE TABLE appreciations_de_devoir (
  id text PRIMARY KEY,

  devoir_id text NOT NULL REFERENCES devoirs(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),

  texte text NOT NULL,

  ecrite_par text REFERENCES personnes(id),
  ecrite_le timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT appreciations_devoir_non_vide CHECK (length(btrim(texte)) > 0)
);

COMMENT ON TABLE appreciations_de_devoir IS
  'Ce que le professeur écrit sur une copie. Moins formelle que celle du '
  'bulletin, et c''est sa valeur : elle porte les conseils qu''un élève peut '
  'suivre pendant qu''il s''en souvient encore.';

CREATE UNIQUE INDEX appreciations_de_devoir_unique
  ON appreciations_de_devoir (devoir_id, personne_id);

-- **Un écran à soi, parce que la plume change de main.** La saisie des notes
-- est fermée au professeur (règle 1) ; l'appréciation lui appartient
-- (règle 24). La loger dans l'écran des saisies l'aurait rendue inatteignable
-- pour celui-là même qui doit l'écrire.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'appreciations', 'consulter', 'ecriture'),
  ('superStaff', 'appreciations', 'consulter', 'lecture'),
  ('staff',      'appreciations', 'consulter', 'lecture'),
  ('tutor',      'appreciations', 'consulter', 'lecture'),
  ('eleve',      'appreciations', 'consulter', 'lecture'),

  -- **Le professeur écrit, et lui seul.** La scolarité lit pour le bulletin ;
  -- elle ne commente pas à sa place.
  ('admin',      'appreciations', 'ecrire',    'ecriture'),
  ('tutor',      'appreciations', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;

-- Ce que le lien ouvre : l'enseignant sur ses classes, l'élève sur lui-même.
INSERT INTO rbac_liens (lien, ecran, action, etendue) VALUES
  ('enseigne',           'appreciations', 'consulter', 'classe'),
  ('enseigne',           'appreciations', 'ecrire',    'classe'),
  ('enseigne_anterieur', 'appreciations', 'consulter', 'classe'),
  ('etudie',             'appreciations', 'consulter', 'soi')
ON CONFLICT DO NOTHING;
