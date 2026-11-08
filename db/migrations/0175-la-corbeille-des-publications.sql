-- 0175 — La corbeille des publications (chantier 0.42, lot 8).
--
-- Une publication supprimée au LMS y garde, trente jours, ce qu'elle était
-- en base : sa ligne et celles qui en dépendent (classes, cohortes, droits,
-- pièces, conversions, documents, fil), en JSON, table par table. Son
-- dossier reste au Drive, à son auteur seul. Rétablie, elle reprend tout ;
-- au terme, la ligne s'efface et le dossier se range à part — aucun fichier
-- ne s'efface (Sadik, 3 nov.).
--
-- **Additive**, passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS lms_corbeille (
  publication_id text PRIMARY KEY,
  auteur text NOT NULL,
  espace text,
  titre text NOT NULL,
  dossier text,
  supprimee_le timestamptz NOT NULL DEFAULT now(),
  contenu jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS lms_corbeille_auteur ON lms_corbeille (auteur, supprimee_le);
