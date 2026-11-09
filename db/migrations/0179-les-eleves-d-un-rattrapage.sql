-- 0179 — Les élèves d'un rattrapage de colle (chantier 0.22.16).
--
-- Un rattrapage visait des groupes de colle ; le planning du centre
-- convoque des élèves un par un (Sadik, 9 nov. 2026). Les élèves nommés
-- s'ajoutent aux groupes, ou les remplacent.
--
-- **Additive**, passée avant la bascule qui la lit.

CREATE TABLE IF NOT EXISTS periodes_eleves (
  periode_id text NOT NULL REFERENCES periodes(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),
  PRIMARY KEY (periode_id, personne_id)
);
CREATE INDEX IF NOT EXISTS periodes_eleves_personne ON periodes_eleves (personne_id);
