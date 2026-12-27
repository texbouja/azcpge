-- 0222 — Les notes saisies (chantier 0.99, lot 15 ; Sadik, 27 déc. 2026).
--
-- Un professeur peut corriger ses copies à la main, ou par ses propres
-- moyens : il saisit l'élève et sa note globale, et dépose s'il le veut le
-- scan de la copie corrigée. Une telle copie n'a ni scan d'origine ni
-- détail par question : `scan` et `noeud` deviennent facultatifs, et
-- `note_saisie` porte la note globale.
--
-- Tout professeur du devoir peut changer une note, en l'enregistrant ;
-- chaque changement s'inscrit au journal des modifications, que
-- l'interface ne montre pas. Le journal survit à la copie retirée.
--
-- **Additive** : deux contraintes relâchées, une colonne et une table
-- neuves. Elle passe avant la bascule qui s'en sert.

ALTER TABLE copies_corrigees
  ALTER COLUMN noeud DROP NOT NULL,
  ALTER COLUMN scan DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS note_saisie numeric(6, 2);

CREATE TABLE IF NOT EXISTS modifications_des_copies (
  id text PRIMARY KEY,
  publication_id text NOT NULL,
  copie_id text NOT NULL,
  eleve_id text NOT NULL,
  auteur_id text NOT NULL,
  genre text NOT NULL,
  avant jsonb,
  apres jsonb NOT NULL,
  le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS modifications_des_copies_publication ON modifications_des_copies (publication_id, le);
