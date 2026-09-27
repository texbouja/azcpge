-- 0067 — Les noms de groupe retirés (chantier 0.14, lot 7).
--
-- **Destructive, seule dans son passage**, après 0066 et la bascule du code
-- qui lit le nom chez la cohorte. Sauvegarde de `migrer-sis` d'abord.
--
-- La rotation désigne désormais toujours sa cohorte (`NOT NULL`) : le
-- groupe d'une semaine du cycle ne peut plus être un nom que rien ne tient.

ALTER TABLE colles_rotation DROP COLUMN IF EXISTS groupe;
ALTER TABLE colles_rotation ALTER COLUMN cohorte_id SET NOT NULL;
ALTER TABLE seances DROP COLUMN IF EXISTS groupe_colle;
ALTER TABLE seances DROP COLUMN IF EXISTS groupe_id;
ALTER TABLE regles_seance DROP COLUMN IF EXISTS groupe_id;
DROP TABLE IF EXISTS periodes_groupes_colle;
