-- 0087 — Le contenu du cahier, en notions (chantier 0.25.1).
--
-- Le contenu d'une séance devient la liste de ses notions, telles que le
-- professeur les a choisies : leur texte, et pour celles du programme
-- officiel, leur référence (le programme, le chapitre, le paragraphe). C'est
-- ce qui permettra de dire quelle part du programme a été traitée.
--
-- **Additive**, passée avant la bascule ; l'ancienne colonne `contenu`
-- s'efface ensuite, seule (0088), avec les entrées d'essai (Sadik, 1ᵉʳ oct.).

ALTER TABLE cahier_entrees ADD COLUMN IF NOT EXISTS notions jsonb NOT NULL DEFAULT '[]'::jsonb;
