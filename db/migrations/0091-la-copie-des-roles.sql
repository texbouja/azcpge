-- 0091 — La copie des rôles (chantier 0.15, lot 10).
--
-- Le socle écrit dans Stalwart une copie des rôles qu'il tient ; il retient
-- ici la dernière qu'il a écrite, pour ne réécrire qu'au changement. Colonne
-- à nous, que Better Auth ignore.
--
-- **Additive.**

ALTER TABLE "identite"."user" ADD COLUMN IF NOT EXISTS "roles_copies" text;
