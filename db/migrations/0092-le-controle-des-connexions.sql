-- 0092 — Le contrôle des connexions (chantier 0.15, lot 12).
--
-- Stalwart ne voit plus les mots de passe : la force brute se joue désormais
-- à la connexion du socle. Deux tables : la limite de débit de Better Auth,
-- gardée en base pour survivre à un redémarrage ; et les adresses qui
-- échouent, bannies aux seuils de Stalwart (cent échecs en un jour, un jour).
--
-- **Additive.**

CREATE TABLE IF NOT EXISTS "identite"."rate_limit" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL UNIQUE,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL
);

CREATE TABLE IF NOT EXISTS "identite"."adresses" (
	"adresse" text PRIMARY KEY NOT NULL,
	"echecs" integer DEFAULT 0 NOT NULL,
	"depuis" timestamp DEFAULT now() NOT NULL,
	"bannie_jusqua" timestamp
);
