-- 0062 — Le TP en cohortes (chantier 0.14, lot 4).
--
-- **Les groupes de TP deviennent des cohortes** : une série « TP — <classe> »
-- par classe (G1, G2). Relevé du 27 sept. : ce partage en demi-classes sert
-- aux TP **et aux cours dédoublés** (382 séances de cours, 318 de TP) — la
-- série *TP* d'une classe porte les deux.
--
-- **Une vue pour toutes les séries : `groupes_de_serie`**, avec sa nature ;
-- `groupes_de_colle` (0060) devient un filtre sur elle, sans changer de
-- colonnes. Pour une classe qui a sa série d'une nature, les cohortes ;
-- sinon, l'inscription (`groupe_colle`, `groupe_tp`).
--
-- **Additive**, passée avant la bascule.

ALTER TABLE regles_seance ADD COLUMN IF NOT EXISTS cohorte_id text REFERENCES cohortes(id);

CREATE OR REPLACE VIEW groupes_de_serie AS
  SELECT s.nature, c.annee, cc.classe_id, m.personne_id, c.nom AS groupe, c.id AS cohorte_id
  FROM cohortes c
  JOIN cohortes_series s ON s.id = c.serie_id AND s.nature IN ('colle', 'tp')
  JOIN cohortes_membres m ON m.cohorte_id = c.id
  JOIN cohortes_classes cc ON cc.cohorte_id = c.id
  JOIN inscriptions i ON i.personne_id = m.personne_id AND i.classe_id = cc.classe_id AND i.annee = c.annee
UNION ALL
  SELECT 'colle', i.annee, i.classe_id, i.personne_id, i.groupe_colle, NULL
  FROM inscriptions i
  WHERE i.groupe_colle IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM cohortes c
      JOIN cohortes_series s ON s.id = c.serie_id AND s.nature = 'colle'
      JOIN cohortes_classes cc ON cc.cohorte_id = c.id
      WHERE c.annee = i.annee AND cc.classe_id = i.classe_id)
UNION ALL
  SELECT 'tp', i.annee, i.classe_id, i.personne_id, i.groupe_tp, NULL
  FROM inscriptions i
  WHERE i.groupe_tp IS NOT NULL
    AND NOT EXISTS (
      SELECT 1 FROM cohortes c
      JOIN cohortes_series s ON s.id = c.serie_id AND s.nature = 'tp'
      JOIN cohortes_classes cc ON cc.cohorte_id = c.id
      WHERE c.annee = i.annee AND cc.classe_id = i.classe_id);

CREATE OR REPLACE VIEW groupes_de_colle AS
  SELECT annee, classe_id, personne_id, groupe, cohorte_id FROM groupes_de_serie WHERE nature = 'colle';
