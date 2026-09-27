-- 0065 — Les colonnes de groupe retirées de l'inscription (chantier 0.14, lot 7).
--
-- **Destructive, seule dans son passage**, après 0064 et la bascule du code
-- qui ne les lit ni ne les écrit plus. La sauvegarde de `migrer-sis` la
-- précède ; les valeurs retirées sont aussi dans les sauvegardes des
-- reprises (`.build/sauvegardes-sis/avant-reprise-{colle,tp}-*.json`).
--
-- `groupe_tp` portait une contrainte (`G1` | `G2`) : elle part avec lui.

ALTER TABLE inscriptions DROP COLUMN IF EXISTS groupe_colle;
ALTER TABLE inscriptions DROP COLUMN IF EXISTS groupe_tp;
