-- 0180 — Le colloscope des rattrapages (chantier 0.22.16).
--
-- Mes colles ouvre planche, dépôt et évaluation par un créneau de
-- colloscope : un rattrapage a le sien, dans un colloscope « rattrapage » de
-- sa classe, que rien n'intègre à l'emploi du temps. La nature s'ajoute aux
-- deux d'avant.
--
-- **Élargit** une contrainte : le code en ligne n'en voit rien.

ALTER TABLE colloscopes DROP CONSTRAINT IF EXISTS colloscopes_nature_check;
ALTER TABLE colloscopes ADD CONSTRAINT colloscopes_nature_check CHECK (nature IN ('colle', 'simulation', 'rattrapage'));
