-- 0017 — La classe connaît l'adresse de son groupe.
--
-- Le calendrier d'une classe vit dans le **compte de groupe** de cette classe
-- (`mpsi1@mpstar.ma`), là où ses élèves le trouvent déjà. Pour y écrire, il
-- faut savoir lequel — et jusqu'ici la liaison se devinait en minusculant le
-- nom de la classe.
--
-- **La devinette est fausse d'un cas sur neuf.** `MP*` n'a pas d'adresse :
-- l'astérisque n'entre pas dans une partie locale, et le centre a nommé ce
-- groupe `mps`. Une règle qui marche huit fois sur neuf s'installe, puis
-- laisse une classe entière sans calendrier sans que rien ne le dise.
--
-- L'adresse du groupe est donc une **propriété de la classe**, constatée une
-- fois et écrite. La seule exception du centre est nommée ici plutôt que
-- cachée dans une normalisation.

ALTER TABLE classes ADD COLUMN IF NOT EXISTS adresse_groupe text;

UPDATE classes
SET adresse_groupe = CASE
  WHEN nom = 'MP*' THEN 'mps'
  ELSE lower(replace(nom, ' ', ''))
END
WHERE adresse_groupe IS NULL;
