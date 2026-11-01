-- 0165 — La nature qui remplace les cours (chantier 0.03.10).
--
-- Sadik, 1er nov. 2026 : « Remplace les cours écrase les séances de son
-- créneau. » Un quatrième comportement de période, à côté de `interrompt`
-- (les journées entières, comme les vacances) : `remplace` — les séances
-- et les colles qui croisent ses heures, ses jours, dès qu'elle est posée.
--
-- **Additive**, passée avant la bascule qui l'emploie.

ALTER TABLE natures_du_temps DROP CONSTRAINT IF EXISTS natures_du_temps_comportement_check;
ALTER TABLE natures_du_temps ADD CONSTRAINT natures_du_temps_comportement_check
  CHECK (comportement IN ('pose', 'interrompt', 'remplace', 'rien'));
