-- 0096 — L'accord d'assistance (chantier 0.16, lot 6).
--
-- La personne qui signale un problème ouvre elle-même l'accès : une durée,
-- retirable. Tant qu'il court, l'admin peut « voir comme » elle.
--
-- **Additive.**

CREATE TABLE IF NOT EXISTS "identite"."assistances" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL REFERENCES "identite"."user"("id") ON DELETE CASCADE,
	"ouvert_le" timestamp DEFAULT now() NOT NULL,
	"echeance" timestamp NOT NULL,
	"retire_le" timestamp
);
CREATE INDEX IF NOT EXISTS "assistances_user" ON "identite"."assistances" ("user_id");
