-- **La garde de l'audimat** (chantier 0.80) : vingt-cinq mois, de quoi
-- comparer deux années scolaires consécutives (Sadik, 21 oct. 2026). Umami
-- n'efface rien de lui-même ; la sauvegarde de la nuit passe ce fichier
-- juste après avoir vidé la base, jamais avant.
--
-- Les visites d'abord, puis les sessions qui n'en portent plus aucune.
BEGIN;
CREATE TEMP TABLE borne AS SELECT now() - interval '25 months' AS avant;
DELETE FROM event_data     WHERE created_at < (SELECT avant FROM borne);
DELETE FROM revenue        WHERE created_at < (SELECT avant FROM borne);
DELETE FROM heatmap_event  WHERE created_at < (SELECT avant FROM borne);
DELETE FROM session_replay WHERE created_at < (SELECT avant FROM borne);
DELETE FROM website_event  WHERE created_at < (SELECT avant FROM borne);
CREATE TEMP TABLE orphelines AS
  SELECT s.session_id FROM session s
  WHERE s.created_at < (SELECT avant FROM borne)
    AND NOT EXISTS (SELECT 1 FROM website_event e WHERE e.session_id = s.session_id);
DELETE FROM session_data WHERE session_id IN (SELECT session_id FROM orphelines);
DELETE FROM session_link WHERE session_id IN (SELECT session_id FROM orphelines);
DELETE FROM session      WHERE session_id IN (SELECT session_id FROM orphelines);
COMMIT;
