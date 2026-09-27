-- 0063 — La simulation de l'oral (chantier 0.14, lot 6).
--
-- **Une colle hors évaluation** (Sadik, 27 sept.) : elle s'organise comme la
-- colle — colloscope, créneaux, colleurs, séries de groupes —, et n'entre
-- dans aucune note, moyenne ni bulletin (`cohortes_natures.evaluee`).
--
-- **Un colloscope par classe, par année et par nature.** Ses séances ont
-- leur nature, `simulation` : le Calendrier la nomme, et Intégrer ne mêle
-- pas ses colles à celles du colloscope des colles. Ses groupes sont ceux de
-- sa série *Simulation*, en cohortes seulement : aucune colonne
-- d'inscription ne les a jamais portés.
--
-- **Additive** (une colonne à défaut, une unicité élargie, des contraintes
-- élargies), passée avant la bascule.

ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS nature text NOT NULL DEFAULT 'colle'
  CHECK (nature IN ('colle', 'simulation'));
ALTER TABLE colloscopes DROP CONSTRAINT IF EXISTS colloscopes_unique;
ALTER TABLE colloscopes ADD CONSTRAINT colloscopes_unique UNIQUE (classe_id, annee, nature);

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances ADD CONSTRAINT seances_type_valide
  CHECK (type IN (
    'cours', 'td', 'tp', 'preparation',
    'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours',
    'colle', 'simulation'
  ));

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_origine;
ALTER TABLE seances ADD CONSTRAINT seances_origine
  CHECK (regle_id IS NOT NULL OR periode_id IS NOT NULL OR detachee OR type IN ('colle', 'simulation'));

CREATE OR REPLACE VIEW groupes_de_serie AS
  SELECT s.nature, c.annee, cc.classe_id, m.personne_id, c.nom AS groupe, c.id AS cohorte_id
  FROM cohortes c
  JOIN cohortes_series s ON s.id = c.serie_id AND s.nature IN ('colle', 'tp', 'simulation')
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
