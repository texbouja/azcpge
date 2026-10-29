-- 0158 — Le mot de passe à changer (chantier 0.15.7).
--
-- Un compte posé à la main, avec un mot de passe que Sadik remet : tant
-- qu'il est marqué ici, le socle le mène à Paramètres › Sécurité ; le
-- changement réussi retire la marque.
--
-- **Additive**, passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS "identite"."mots_de_passe_a_changer" (
	"user_id" text PRIMARY KEY NOT NULL REFERENCES "identite"."user"("id") ON DELETE CASCADE,
	"pose_le" timestamp DEFAULT now() NOT NULL
);
