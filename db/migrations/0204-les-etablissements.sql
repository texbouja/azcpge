-- 0204 — Les établissements (chantier 0.97 ; Sadik, 12 déc. 2026).
--
-- Le centre réunit deux institutions dans les mêmes locaux, Al Zahrawi et
-- Abulcasis. L'établissement d'un élève est celui de son inscription, et
-- il ne suit pas la classe : un élève inscrit à Abulcasis peut suivre la
-- MP* sans cesser d'en être. Une lettre de recommandation signe du nom de
-- l'établissement de l'élève.
--
-- **Additive** : une table neuve, et une colonne nulle sur `personnes`.
-- Les noms et les rattachements se posent à part (scripts/az).

CREATE TABLE IF NOT EXISTS etablissements (
  id text PRIMARY KEY,
  nom text NOT NULL
);

ALTER TABLE personnes ADD COLUMN IF NOT EXISTS etablissement_id text REFERENCES etablissements(id);
