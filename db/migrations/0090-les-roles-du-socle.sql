-- 0090 — Les rôles du socle (chantier 0.15, lot 9).
--
-- Le socle porte les rôles du centre (FOUNDATIONS.md) : le greffon `admin` de
-- Better Auth les range dans le compte (`role`, un ou plusieurs noms séparés
-- par des virgules), avec le bannissement d'un compte. `impersonated_by` est
-- exigé par le greffon ; l'usurpation, elle, est fermée.
--
-- **Additive** : un socle encore sur l'identification Stalwart ne lit pas ce
-- schéma.

ALTER TABLE "identite"."user" ADD COLUMN IF NOT EXISTS "role" text;
ALTER TABLE "identite"."user" ADD COLUMN IF NOT EXISTS "banned" boolean DEFAULT false;
ALTER TABLE "identite"."user" ADD COLUMN IF NOT EXISTS "ban_reason" text;
ALTER TABLE "identite"."user" ADD COLUMN IF NOT EXISTS "ban_expires" timestamp;
ALTER TABLE "identite"."session" ADD COLUMN IF NOT EXISTS "impersonated_by" text;
