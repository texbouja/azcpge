-- 0088 — L'ancien contenu s'efface (chantier 0.25.1, lot 3).
--
-- Le contenu d'une séance est fait de notions (0087). Les entrées écrites
-- avant ne sont que des essais : « Ne prends pas en compte ce qui est déjà
-- dans la base. Tu peux même le supprimer » (Sadik, 1ᵉʳ oct.). Elles
-- s'effacent, leurs pièces avec elles (`ON DELETE CASCADE`), puis la
-- colonne.
--
-- **Destructive**, passée seule, après la bascule du code qui n'emploie plus
-- `contenu`. Les fichiers des pièces restent dans le Drive du professeur :
-- c'est à lui d'en disposer.

DELETE FROM cahier_entrees;
ALTER TABLE cahier_entrees DROP COLUMN IF EXISTS contenu;
