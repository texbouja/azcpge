-- 0116 — Les passages de l'horloge (chantier 0.10.6, lot 1).
--
-- L'agenda des tâches du socle se déclare dans le code
-- (`lib/horloge/agenda.ts`) ; la base garde, par tâche, son dernier passage
-- et son issue — ce qui permet de rattraper une heure manquée, et une seule
-- fois. Additive : passée avant la bascule qui la lit.

CREATE TABLE IF NOT EXISTS horloge_passages (
  tache text PRIMARY KEY,
  passe_le timestamptz NOT NULL,
  issue text NOT NULL CHECK (issue IN ('ok', 'echec')),
  detail text
);
