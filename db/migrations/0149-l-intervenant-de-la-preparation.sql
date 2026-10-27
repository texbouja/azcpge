-- 0149 — L'intervenant de la préparation (chantier 0.03.6).
--
-- Sadik, 27 oct. 2026 : une séance de préparation peut être tenue par un
-- autre professeur que celui du cours. La règle le nomme ; ses séances le
-- portent comme leur remplaçant (`seances.remplacant_id`, déjà lu par
-- l'emploi du temps, Ma semaine et la tâche d'appel).
--
-- **Additive**, passée avant la bascule : vide, la règle se calcule comme
-- avant.

ALTER TABLE regles_seance ADD COLUMN IF NOT EXISTS intervenant_id text REFERENCES personnes(id);
