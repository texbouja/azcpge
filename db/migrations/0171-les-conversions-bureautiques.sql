-- 0171 — Les conversions bureautiques (chantier 0.50.2).
--
-- Une pièce bureautique d'une publication (Word, PowerPoint, Excel,
-- OpenDocument), convertie en PDF par OnlyOffice. `source_blob` : le fichier
-- converti — l'original changé, la conversion se refait. `pdf_piece` : la
-- pièce rattachée qui porte le PDF. `essais`, `echec` : un échec se retente
-- trois fois.
--
-- **Additive**, passée avant la bascule qui la lit.

CREATE TABLE IF NOT EXISTS lms_conversions (
  piece_id text PRIMARY KEY REFERENCES lms_pieces(id) ON DELETE CASCADE,
  source_blob text NOT NULL,
  pdf_piece text REFERENCES lms_pieces(id) ON DELETE SET NULL,
  essais integer NOT NULL DEFAULT 0,
  echec text,
  convertie_le timestamptz,
  tentee_le timestamptz NOT NULL DEFAULT now()
);
