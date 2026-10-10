-- 0120 — Les compagnons d'une pièce (chantier 0.32.4, lot 1).
--
-- Un document joint depuis Contenu part avec ses compagnons — les images
-- qu'il appelle, son PDF — publiés et retirés avec lui. Un compagnon porte
-- la pièce qu'il accompagne ; une pièce ordinaire, rien.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_pieces
  ADD COLUMN IF NOT EXISTS rattachee_a text REFERENCES lms_pieces(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS lms_pieces_rattachee_a ON lms_pieces (rattachee_a);
