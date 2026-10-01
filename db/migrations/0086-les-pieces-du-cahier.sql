-- 0086 — Les pièces du cahier de textes (chantier 0.25).
--
-- « OK pour les attachements ; sur téléphone le prof peut aussi écrire un
-- manuscrit et photographier » (Sadik, 1ᵉʳ oct.). Une pièce est un fichier
-- du Drive du centre (0.21), rangé dans le dossier du professeur :
-- `<Matière>/Cahier de textes/<Classe>/`, partagé à lui et à la direction.
-- Le nom, la taille et le type se lisent dans Files ; la base ne garde que
-- le nœud et le rang.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS cahier_pieces (
  id text PRIMARY KEY,
  seance_id text NOT NULL REFERENCES cahier_entrees(seance_id) ON DELETE CASCADE,
  noeud text NOT NULL,
  rang integer NOT NULL,
  ajoutee_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cahier_pieces_seance ON cahier_pieces (seance_id, rang);
