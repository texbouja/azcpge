-- 0115 — Les colonnes muettes de la planche (chantier 0.22.9, lot 7).
--
-- Depuis 0114, les fichiers d'une colle vivent au dépôt de la séance
-- (`colles_depots`) : `fichier` et `fichier_nom` de la planche ne portent
-- plus rien. `riche` et `markdown` venaient de 0113, chantier 0.22.8
-- abandonné. Relevé avant retrait (7 oct.) : les trois premières vides, la
-- dernière ne porte que des copies de `source`, 16 identiques, 2 plus
-- anciennes.
--
-- **Destructive** : passée après la bascule du code qui ne les lit plus
-- (`c704b8fa`), jamais avec ; la sauvegarde la précède.

ALTER TABLE colles_planches DROP COLUMN IF EXISTS fichier;
ALTER TABLE colles_planches DROP COLUMN IF EXISTS fichier_nom;
ALTER TABLE colles_planches DROP COLUMN IF EXISTS riche;
ALTER TABLE colles_planches DROP COLUMN IF EXISTS markdown;
