-- 0167 — La salle d'une période (chantier 0.03.10).
--
-- Sadik, 1er nov. 2026 : une nature qui pose ou remplace des séances a une
-- salle ; vide, elle est ignorée ; sinon elle passe à ses séances — l'emploi
-- du temps, les calendriers. Le rattrapage de colle garde la sienne dans sa
-- face (0.22).
--
-- **Additive**, passée avant la bascule qui la lit : le code lit toutes les
-- colonnes de la période.

ALTER TABLE periodes ADD COLUMN IF NOT EXISTS salle text;
