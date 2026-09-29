-- 0073 — Le programme quitte la planche (chantier 0.22, lot 6).
--
-- **Destructive, seule dans son passage**, après 0072 et la bascule du code
-- qui lit le programme dans `colles_programmes`. Sauvegarde de `migrer-sis`
-- d'abord.
--
-- Toute planche est désormais celle d'un élève (`NOT NULL`).

ALTER TABLE colles_planches DROP COLUMN IF EXISTS programme;
ALTER TABLE colles_planches ALTER COLUMN eleve_id SET NOT NULL;
