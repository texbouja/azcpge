-- 0022 — Ce qu'un lien ouvre se déclare (chantier 0.04, règle 21).
--
-- Le centre a déjà un tableau des droits : `rbac_ecrans` dit *quel rôle, quel
-- écran, quelle action*. Il se lit, il se discute, il s'audite. Mais il ne dit
-- rien des **classes**, et c'est pourtant de classes qu'il s'agit dès qu'on
-- parle d'un professeur ou d'un élève.
--
-- Cette part-là n'était écrite nulle part : elle se déduisait du fait qu'une
-- affectation existe. Le contrôle était bon, mais la règle **n'existait que
-- dans du code** — elle ne se lisait pas, elle était d'un seul bloc, et elle
-- donnait sans qu'on le demande.
--
-- Voici son jumeau : *quel lien, quel écran, quelle action*.
--
-- **Les deux tables se rencontrent, elles ne se répètent pas.** `rbac_ecrans`
-- dit ce qu'on a le droit de faire ; celle-ci dit **sur qui**. Recopier ici
-- une colonne `acces` laisserait les deux se contredire, et il faudrait alors
-- décider laquelle ment.
--
-- **Ce sont les natures de lien qui s'y déclarent, jamais les classes.** Une
-- classe nouvelle est prise en charge sans qu'on touche à cette table ; l'y
-- inscrire obligerait à la reprendre chaque septembre, et dirait à deux
-- endroits qui enseigne quoi.

CREATE TABLE rbac_liens (
  -- Comment la personne tient à la classe. `enseigne_anterieur` n'est pas un
  -- lien de plus : c'est le même enseignement, quand la direction a voulu
  -- qu'il porte aussi sur ce qui précède la prise de charge (règle 23).
  lien    text NOT NULL,
  ecran   text NOT NULL,
  action  text NOT NULL,
  -- Jusqu'où le lien porte **à l'intérieur** de la classe : toute la classe,
  -- ou la seule personne. C'est la différence entre le professeur qui voit qui
  -- manque et l'élève qui voit ses propres absences.
  etendue text NOT NULL,

  PRIMARY KEY (lien, ecran, action),
  CONSTRAINT rbac_liens_lien_valide
    CHECK (lien IN ('enseigne', 'enseigne_anterieur', 'etudie')),
  CONSTRAINT rbac_liens_etendue_valide
    CHECK (etendue IN ('classe', 'soi'))
);

COMMENT ON TABLE rbac_liens IS
  'Ce qu''un lien à une classe donne le droit de voir. Jumeau de rbac_ecrans : '
  'celle-là dit ce qu''on peut faire, celle-ci sur qui. L''absence de ligne '
  'vaut refus.';

-- **L'absence de ligne vaut refus**, comme pour `rbac_ecrans` : une liste
-- blanche, et rien d'implicite.
INSERT INTO rbac_liens (lien, ecran, action, etendue) VALUES
  -- Qui enseigne voit **tout l'emploi du temps** de ses classes, pas seulement
  -- ses propres heures : sans les cinq autres heures du jeudi, il ne peut ni
  -- proposer un rattrapage ni comprendre une fatigue.
  ('enseigne',           'edt',      'consulter', 'classe'),
  ('enseigne',           'agenda',   'consulter', 'classe'),
  ('enseigne',           'absences', 'consulter', 'classe'),
  ('enseigne',           'absences', 'appeler',   'classe'),
  ('enseigne',           'notes',    'consulter', 'classe'),

  -- La clause de la règle 23. Elle ne s'ouvre pas toute seule : elle existe
  -- parce que la direction l'a posée sur l'affectation.
  ('enseigne_anterieur', 'notes',    'consulter', 'classe'),

  -- L'élève voit l'emploi du temps et l'agenda **de sa classe** — c'est le
  -- même objet pour tout le monde —, mais ses absences et ses notes à lui.
  ('etudie',             'edt',      'consulter', 'classe'),
  ('etudie',             'agenda',   'consulter', 'classe'),
  ('etudie',             'absences', 'consulter', 'soi'),
  ('etudie',             'notes',    'consulter', 'soi');

-- Ce qui n'est **pas** là se lit aussi : aucun lien n'ouvre `absences.
-- justifier`. La justification revient à la scolarité, qui ne tient pas la
-- classe par un lien mais par sa charge — et qui les voit donc toutes.
