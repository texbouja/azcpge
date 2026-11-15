-- 0184 — L'activité en présentiel, l'épreuve publiée (chantier 0.20.10).
--
-- Sadik, 15 nov. 2026 : une case dit qu'une activité est tenue par des
-- séances en présentiel — elles seules sont des natures de l'Agenda ; et
-- l'Agenda publie ses épreuves, qui entrent alors dans Mes tâches et
-- Absences, comme il publie un devoir.
--
-- **Ajoute** deux colonnes. Les activités de la concentration de novembre,
-- programmées le 15 par l'agent, sont en présentiel ; leurs épreuves,
-- intégrées, sont publiées : rien ne disparaît de Mes tâches.

ALTER TABLE cohortes ADD COLUMN IF NOT EXISTS presentiel boolean NOT NULL DEFAULT false;
ALTER TABLE periodes ADD COLUMN IF NOT EXISTS publiee_le timestamptz;

UPDATE cohortes k SET presentiel = true
  FROM periodes_cohortes pc JOIN periodes p ON p.id = pc.periode_id AND p.type = 'activite'
 WHERE pc.cohorte_id = k.id AND k.origine = 'professeur';

UPDATE periodes SET publiee_le = now()
 WHERE type = 'activite' AND etat = 'integree' AND publiee_le IS NULL;
