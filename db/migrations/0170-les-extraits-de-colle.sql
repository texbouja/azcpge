-- 0170 — Les extraits de colle (chantier 0.22.13, lot 4).
--
-- Une page de PDF qu'une planche cite seule, recadrée sur son encre, une
-- fois pour toutes : l'élève et la direction la relisent sans que Typst la
-- recompose. `blob_id` est celui du fichier recadré : un dépôt remplacé se
-- recadre de nouveau.
--
-- **Additive**, passée avant la bascule qui la lit.

CREATE TABLE IF NOT EXISTS colles_extraits (
  depot_id text NOT NULL REFERENCES colles_depots(id) ON DELETE CASCADE,
  page integer NOT NULL CHECK (page >= 1),
  blob_id text NOT NULL,
  pdf bytea NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (depot_id, page)
);
