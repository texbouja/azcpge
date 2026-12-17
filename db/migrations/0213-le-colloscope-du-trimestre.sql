-- **Le colloscope du trimestre** (0.22.23, lot 3 ; Sadik, 16 déc. 2026 :
-- « que l'ancienne programmation disparaisse complètement pour laisser place
-- à la nouvelle pour la semaine du 14 décembre »). Une classe tient un
-- colloscope par trimestre : chacun commence à `debut_le` et court jusqu'à
-- la veille du suivant. Vide : depuis le début de l'année — tous ceux
-- d'avant cette migration.
--
-- Un nouveau colloscope ne remplace plus l'ancien : les créneaux du premier
-- restent, et avec eux ses planches et ses notes.
--
-- **Additive** : le code d'avant lit le seul colloscope de chaque classe,
-- et il n'y en a encore qu'un. La migration passe avant la bascule.
ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS debut_le date;

ALTER TABLE colloscopes DROP CONSTRAINT IF EXISTS colloscopes_unique;
-- Le niveau en est : ceux des simulations n'ont pas de classe, un par niveau.
ALTER TABLE colloscopes
  ADD CONSTRAINT colloscopes_unique UNIQUE NULLS NOT DISTINCT (classe_id, niveau, annee, nature, debut_le);
