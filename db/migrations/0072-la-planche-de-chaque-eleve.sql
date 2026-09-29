-- 0072 — La planche de chaque élève (chantier 0.22, lot 6).
--
-- Une colle est un oral passé à plusieurs dans la même salle, en même temps,
-- la parole en alternance : **chaque élève a son sujet**. La planche est donc
-- par créneau, semaine **et élève** ; le programme de la semaine, lui, est
-- celui de la colle, commun au groupe — il passe dans sa propre table, où il
-- s'écrit une fois.
--
-- Les planches écrites avant (une par groupe) vont au premier élève du
-- groupe de cette semaine-là, par nom.
--
-- **Additive**, passée avant la bascule. 0073, destructive et seule, retire
-- ensuite `colles_planches.programme` et rend `eleve_id` obligatoire.

CREATE TABLE IF NOT EXISTS colles_programmes (
  creneau_id text NOT NULL,
  semaine date NOT NULL,
  programme text NOT NULL,
  auteur text NOT NULL,
  modifie_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (creneau_id, semaine)
);

INSERT INTO colles_programmes (creneau_id, semaine, programme, auteur, modifie_le)
SELECT creneau_id, semaine, programme, auteur, coalesce(modifie_le, cree_le)
FROM colles_planches
WHERE programme IS NOT NULL AND programme <> ''
ON CONFLICT DO NOTHING;

ALTER TABLE colles_planches ADD COLUMN IF NOT EXISTS eleve_id text;

UPDATE colles_planches p
SET eleve_id = (
  SELECT m.personne_id
  FROM seances s
  JOIN cohortes_membres m ON m.cohorte_id = s.cohorte_id
  JOIN personnes pe ON pe.id = m.personne_id
  WHERE s.creneau_colle_id = p.creneau_id
    AND s.debut >= p.semaine::timestamp
    AND s.debut < p.semaine::timestamp + interval '7 days'
  ORDER BY pe.nom, pe.prenom
  LIMIT 1
)
WHERE p.eleve_id IS NULL;

ALTER TABLE colles_planches DROP CONSTRAINT IF EXISTS colles_planches_unique;
ALTER TABLE colles_planches ADD CONSTRAINT colles_planches_unique UNIQUE (creneau_id, semaine, eleve_id);
