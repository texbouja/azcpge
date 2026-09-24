-- 0050 — Le code d'inscription (chantier 0.13, lot 6).
--
-- **L'identifiant que le centre donne à chaque inscrit** — celui qui tient là
-- où un nom porte une faute de frappe, et qui distingue deux homonymes.
-- L'adresse du centre sert à se connecter ; le code sert à reconnaître la
-- personne d'un fichier à l'autre.
--
-- Il vit ici et non dans l'annuaire : un compte Stalwart n'a aucun champ
-- libre (`describe Account`, v0.16.19). Il est facultatif — le centre ne l'a
-- pas encore transmis — et unique quand il est là.
--
-- Additive : l'ancien code ignore la colonne.

ALTER TABLE personnes ADD COLUMN IF NOT EXISTS code_inscription text;

CREATE UNIQUE INDEX IF NOT EXISTS personnes_code_inscription
  ON personnes (code_inscription)
  WHERE code_inscription IS NOT NULL;
