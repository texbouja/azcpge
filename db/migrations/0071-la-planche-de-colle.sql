-- 0071 — La planche de colle (chantier 0.22, lot 6).
--
-- Une planche par créneau et par semaine (son lundi), écrite par le colleur
-- du créneau dans l'un de trois modes : un fichier déposé (PDF, image), le
-- texte riche (le JSON de l'éditeur, tel qu'écrit), le Markdown (tel
-- qu'écrit). Le programme de la semaine l'accompagne.
--
-- **Pas de clé étrangère vers le créneau** : un ré-import du colloscope
-- recrée ses créneaux, et une suppression en cascade effacerait le travail
-- des colleurs. Une planche orpheline se garde.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS colles_planches (
  id text PRIMARY KEY,
  creneau_id text NOT NULL,
  semaine date NOT NULL,
  mode text NOT NULL CHECK (mode IN ('fichier', 'riche', 'markdown')),
  source text,
  fichier text,
  fichier_nom text,
  programme text,
  auteur text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifie_le timestamptz,
  CONSTRAINT colles_planches_unique UNIQUE (creneau_id, semaine)
);
