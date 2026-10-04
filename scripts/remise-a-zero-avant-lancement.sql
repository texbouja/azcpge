-- Remise à zéro de l'exploitation, avant le lancement du 5 octobre 2026
-- (Sadik, 4 oct.). Ponctuelle : ne se rejoue pas.
--
-- La structure est valide et reste — inscriptions, emplois du temps, Agenda,
-- colloscopes, séances, groupes de colle. Part ce que l'exploitation a
-- produit pendant les essais : les absences et les appels, l'activité des
-- colles, et les marques des rappels envoyés. La démonstration est épargnée.
--
-- Une transaction ; une sauvegarde d'abord (scripts/sauvegarder-sis.sh).
--   docker exec -i sis-db psql -U … -d sis -v ON_ERROR_STOP=1 < ce-fichier

BEGIN;

CREATE TEMP TABLE demo_classes ON COMMIT DROP AS
  SELECT id FROM classes WHERE demonstration;
CREATE TEMP TABLE demo_seances ON COMMIT DROP AS
  SELECT id FROM seances WHERE classe_id IN (SELECT id FROM demo_classes);
CREATE TEMP TABLE demo_creneaux ON COMMIT DROP AS
  SELECT cr.id FROM colles_creneaux cr
    JOIN colles_lignes l ON l.id = cr.ligne_id
    JOIN colloscopes co ON co.id = l.colloscope_id
   WHERE co.classe_id IN (SELECT id FROM demo_classes);

-- Les absences, leurs justifications, et les appels.
DELETE FROM presences WHERE seance_id NOT IN (SELECT id FROM demo_seances);
UPDATE seances SET appel_le = NULL, appel_par = NULL, rappel_appel_le = NULL
 WHERE id NOT IN (SELECT id FROM demo_seances)
   AND (appel_le IS NOT NULL OR appel_par IS NOT NULL OR rappel_appel_le IS NOT NULL);

-- L'activité des colles : évaluations (et leurs notes, en cascade),
-- planches, publications des rapports, clôtures, programmes.
DELETE FROM colles_evaluations WHERE creneau_id NOT IN (SELECT id FROM demo_creneaux);
DELETE FROM colles_planches    WHERE creneau_id NOT IN (SELECT id FROM demo_creneaux);
DELETE FROM colles_publications WHERE creneau_id NOT IN (SELECT id FROM demo_creneaux);
DELETE FROM colles_clotures    WHERE creneau_id NOT IN (SELECT id FROM demo_creneaux);
DELETE FROM colles_programmes  WHERE creneau_id NOT IN (SELECT id FROM demo_creneaux);
DELETE FROM colles_programmes_semaine WHERE classe_id NOT IN (SELECT id FROM demo_classes);

-- Les marques des rappels envoyés.
DELETE FROM cahier_rappels WHERE seance_id NOT IN (SELECT id FROM demo_seances);
DELETE FROM colles_programmes_rappels WHERE classe_id NOT IN (SELECT id FROM demo_classes);
DELETE FROM colles_rapports_rappels
 WHERE personne_id NOT IN (SELECT id FROM personnes WHERE demonstration);

COMMIT;
