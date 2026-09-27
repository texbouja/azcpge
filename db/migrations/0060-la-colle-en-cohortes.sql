-- 0060 — La colle en cohortes (chantier 0.14, lot 2).
--
-- **Les groupes de colle deviennent des cohortes** : une série « Colles —
-- <classe> » par classe, une cohorte par groupe. Ce passage est additif :
-- les anciennes formes (`inscriptions.groupe_colle`, les noms de la
-- rotation, des séances, des rattrapages) restent jusqu'au lot 7.
--
-- **Une lecture, deux formes : la vue `groupes_de_colle`.** Pour une classe
-- qui a une série *Colle*, l'appartenance se lit dans les cohortes ; sinon,
-- dans l'inscription. Les lecteurs lisent la vue et restent justes avant,
-- pendant et après la reprise (`scripts/reprendre-les-cohortes.mjs`).
--
-- **Additive**, passée avant la bascule.

ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS serie_id text REFERENCES cohortes_series(id);
ALTER TABLE colles_rotation ADD COLUMN IF NOT EXISTS cohorte_id text REFERENCES cohortes(id);
ALTER TABLE seances ADD COLUMN IF NOT EXISTS cohorte_id text REFERENCES cohortes(id);
CREATE INDEX IF NOT EXISTS seances_cohorte ON seances (cohorte_id);

CREATE TABLE IF NOT EXISTS periodes_cohortes (
  periode_id text NOT NULL REFERENCES periodes(id) ON DELETE CASCADE,
  cohorte_id text NOT NULL REFERENCES cohortes(id),
  PRIMARY KEY (periode_id, cohorte_id)
);

CREATE OR REPLACE VIEW groupes_de_colle AS
  -- Les cohortes : l'élève, dans l'une des classes de sa cohorte.
  SELECT c.annee, cc.classe_id, m.personne_id, c.nom AS groupe, c.id AS cohorte_id
  FROM cohortes c
  JOIN cohortes_series s ON s.id = c.serie_id AND s.nature = 'colle'
  JOIN cohortes_membres m ON m.cohorte_id = c.id
  JOIN cohortes_classes cc ON cc.cohorte_id = c.id
  JOIN inscriptions i ON i.personne_id = m.personne_id AND i.classe_id = cc.classe_id AND i.annee = c.annee
UNION ALL
  -- L'inscription, pour une classe qui n'a pas encore de série Colle.
  SELECT i.annee, i.classe_id, i.personne_id, i.groupe_colle AS groupe, NULL AS cohorte_id
  FROM inscriptions i
  WHERE i.groupe_colle IS NOT NULL
    AND NOT EXISTS (
      SELECT 1
      FROM cohortes c
      JOIN cohortes_series s ON s.id = c.serie_id AND s.nature = 'colle'
      JOIN cohortes_classes cc ON cc.cohorte_id = c.id
      WHERE c.annee = i.annee AND cc.classe_id = i.classe_id
    );
