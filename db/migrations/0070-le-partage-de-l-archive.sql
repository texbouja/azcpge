-- 0070 — Le partage d'une archive (chantier 0.20.1, lot 5).
--
-- Une publication adressée à des activités toutes passées leur fin passe en
-- lecture dans Stalwart au prochain geste de son auteur (Sadik, 28 sept.).
-- La colonne dit que c'est fait : on ne le refait pas à chaque visite.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS partage_archive_le timestamptz;
