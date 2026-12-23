-- 0215 — La copie tenue par son correcteur (chantier 0.99, lot 5 ; Sadik,
-- 23 déc. 2026).
--
-- Le relevé des copies corrigées quitte le SIS : il se tient dans la
-- publication du devoir, en Espaces communs, où chaque professeur voit son
-- paquet et y reporte ses rectifications, question par question. Il livre
-- ensuite un relevé (xlsx) à l'administration, et rend lui-même les copies.
--
-- Une copie se rattache donc à la publication qui porte le sujet et le
-- barème, et non plus à un devoir du SIS. `rectifications` tient ce que le
-- professeur a reporté : `{ "P3": 2 }` — les points qu'il retient là où il
-- s'écarte de la proposition.
--
-- **Additive** : le code d'avant lit `devoir_id`, qui reste, et ignore les
-- colonnes neuves. Les colonnes de la livraison et l'écran *Corrections*
-- tombent avec la migration suivante, après la bascule.

ALTER TABLE copies_corrigees
  ADD COLUMN IF NOT EXISTS publication_id text REFERENCES lms_publications(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS rectifications jsonb NOT NULL DEFAULT '{}';
ALTER TABLE copies_corrigees ALTER COLUMN devoir_id DROP NOT NULL;

-- Le DS 6 de maths des MP, seul corrigé jusqu'ici : sa publication est
-- celle d'où la correction a lu le sujet.
UPDATE copies_corrigees
   SET publication_id = 'da65bfa4-0d31-4c10-82c0-c989d4056ccf'
 WHERE publication_id IS NULL
   AND devoir_id = 'bdf386a1-5790-493a-b0b8-5a21227025a9'
   AND EXISTS (SELECT 1 FROM lms_publications WHERE id = 'da65bfa4-0d31-4c10-82c0-c989d4056ccf');

CREATE UNIQUE INDEX IF NOT EXISTS copies_corrigees_publication_eleve
  ON copies_corrigees (publication_id, personne_id);
