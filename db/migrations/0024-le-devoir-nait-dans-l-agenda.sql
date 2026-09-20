-- 0024 — Le devoir naît dans l'agenda, et la note n'existe qu'une fois saisie
-- (chantier 0.04, lot 1, règles 6 à 10).
--
-- **Un devoir naît dans l'agenda et nulle part ailleurs.** C'est déjà l'agenda
-- qui programme le temps du centre et qui sait cocher des classes cibles :
-- poser un événement de nature `devoir` y fait naître, du même geste, son
-- entrée. Les classes ne sont donc écrites **qu'une fois** — dans
-- `periodes_classes` —, et rien ne peut diverger.
--
-- Ce sont ces classes, et elles seules, qui rendent un devoir commun : quatre
-- cochées font l'un, une seule fait l'autre, et c'est le même objet. Le DS
-- commun n'est pas pratiqué dans tous les centres ; une table qui le porterait
-- en dur serait à défaire dans le premier qui ne le pratique pas.

CREATE TABLE devoirs (
  id text PRIMARY KEY,

  -- **Un devoir est une période, vue par le métier.** Le lien est un contre
  -- un, et il n'est **pas** en cascade : la règle 10 refuse de supprimer un
  -- devoir noté, et une cascade l'aurait fait en silence.
  periode_id text NOT NULL UNIQUE REFERENCES periodes(id),

  -- La matière du devoir. Elle ne se déduit pas de la période, qui n'en porte
  -- pas : un concours blanc couvre plusieurs matières, un DS en vise une.
  matiere_id text NOT NULL REFERENCES matieres(id),

  -- Sur combien la copie est notée. Beaucoup de DS se notent sur 20, certains
  -- sur 40 ou sur 60 — la ramener sur 20 est un calcul, et **rien de ce qui se
  -- calcule ne se stocke** (règle 3).
  bareme numeric(6, 2) NOT NULL,

  -- Ce que le devoir pèse dans la moyenne de sa matière.
  coefficient numeric(6, 2) NOT NULL DEFAULT 1,

  cree_le timestamptz NOT NULL DEFAULT now(),
  cree_par text REFERENCES personnes(id),

  CONSTRAINT devoirs_bareme_positif CHECK (bareme > 0),
  CONSTRAINT devoirs_coefficient_positif CHECK (coefficient > 0)
);

COMMENT ON TABLE devoirs IS
  'La face métier d''une période de nature « devoir » : sa matière, son '
  'barème, son coefficient. Ses classes vivent dans periodes_classes, et nulle '
  'part ailleurs. Le trimestre ne s''y trouve pas : il se déduit de la date.';

COMMENT ON COLUMN devoirs.periode_id IS
  'Sans ON DELETE CASCADE, délibérément : un devoir noté refuse d''être '
  'supprimé, et une cascade l''aurait emporté sans que personne le voie.';

CREATE INDEX devoirs_matiere ON devoirs (matiere_id);

-- **Une ligne de note naît à la première saisie**, y compris quand cette
-- saisie est « absent » (règle 9). Créer deux cents lignes vides à la
-- programmation d'un DS remplirait la base d'entrées mortes — et une
-- correction dans l'agenda les laisserait orphelines sans que personne les
-- voie.
--
-- C'est aussi ce qui distingue *pas encore corrigé* (aucune ligne) de *copie
-- non rendue* (une ligne, absente).
CREATE TABLE notes (
  id text PRIMARY KEY,
  devoir_id text NOT NULL REFERENCES devoirs(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),

  -- **La note brute, et elle seule** : c'est la seule chose que le correcteur
  -- ait écrite. La note sur 20, la moyenne et le rang se calculent — les
  -- écrire ici donnerait des chiffres d'avant que plus rien ne corrigerait
  -- (règle 3).
  valeur numeric(6, 2),

  -- **Une absence n'est pas un zéro** (règle 5). Elle sort du numérateur et du
  -- dénominateur, elle n'a pas de rang, et elle n'entre pas dans les extrêmes
  -- qui fixent l'échelle.
  absent boolean NOT NULL DEFAULT false,

  saisie_par text NOT NULL REFERENCES personnes(id),
  saisie_le timestamptz NOT NULL DEFAULT now(),

  -- Une copie par élève et par devoir.
  CONSTRAINT notes_unique UNIQUE (devoir_id, personne_id),

  -- Absent **ou** noté, jamais les deux, jamais ni l'un ni l'autre : une ligne
  -- qui ne dirait rien serait une entrée morte, exactement ce que la règle 9
  -- refuse.
  CONSTRAINT notes_absent_ou_notee
    CHECK ((absent AND valeur IS NULL) OR (NOT absent AND valeur IS NOT NULL)),

  CONSTRAINT notes_valeur_positive CHECK (valeur IS NULL OR valeur >= 0)
);

CREATE INDEX notes_devoir ON notes (devoir_id);
CREATE INDEX notes_personne ON notes (personne_id);

COMMENT ON TABLE notes IS
  'Une note brute, née de sa première saisie. Rien de calculé ne s''y trouve : '
  'harmoniser une copie déplace toute l''épreuve, et un nombre écrit ici '
  'resterait celui d''avant.';

-- L'écran des devoirs. La saisie revient à la scolarité ; le professeur lit,
-- il n'écrit pas — **il ne perd pas la vue, il perd la plume** (règle 1).
-- D'où `rectifier`, qui est son recours : il signale, la scolarité tranche.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'notes', 'consulter',  'ecriture'),
  ('superStaff', 'notes', 'consulter',  'lecture'),
  ('staff',      'notes', 'consulter',  'lecture'),
  ('tutor',      'notes', 'consulter',  'lecture'),
  ('eleve',      'notes', 'consulter',  'lecture'),

  ('admin',      'notes', 'saisir',     'ecriture'),
  ('superStaff', 'notes', 'saisir',     'ecriture'),
  ('staff',      'notes', 'saisir',     'ecriture'),

  -- Le professeur signale ; il ne corrige pas. Deux personnes qui corrigent la
  -- même note finissent par se contredire.
  ('admin',      'notes', 'rectifier',  'ecriture'),
  ('tutor',      'notes', 'rectifier',  'ecriture')
ON CONFLICT DO NOTHING;
