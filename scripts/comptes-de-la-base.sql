-- Les comptes d'une nuit (chantier 0.10.3) : notés par la sauvegarde juste
-- après le vidage, retrouvés par l'épreuve de restauration dans la copie.
SELECT 'personnes', count(*) FROM personnes
UNION ALL SELECT 'inscriptions', count(*) FROM inscriptions
UNION ALL SELECT 'seances', count(*) FROM seances
UNION ALL SELECT 'notes', count(*) FROM notes
UNION ALL SELECT 'colles_evaluations', count(*) FROM colles_evaluations
UNION ALL SELECT 'lms_publications', count(*) FROM lms_publications
UNION ALL SELECT 'identite.user', count(*) FROM identite."user";
