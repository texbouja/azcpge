-- 0108 — Le frein des comptes (chantier 0.15.2, lot 3).
--
-- Le bannissement par adresse ne freine pas une attaque répartie sur
-- plusieurs adresses. Les échecs se comptent aussi par compte : dix en une
-- heure ferment sa connexion par mot de passe un quart d'heure (Sadik,
-- 4 oct.). Le compte reste ouvert par clé d'accès et par Google.
--
-- **Additive**, passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS "identite"."comptes_freines" (
	"email" text PRIMARY KEY NOT NULL,
	"echecs" integer DEFAULT 0 NOT NULL,
	"depuis" timestamp DEFAULT now() NOT NULL,
	"ferme_jusqua" timestamp
);
