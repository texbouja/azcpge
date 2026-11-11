-- 0182 — Les énoncés du colleur (Sadik, 11 nov. 2026).
--
-- « Un prof peut ne jamais envoyer ses énoncés » : un réglage par colleur, à
-- côté de sa voie de publication. Faux, le rapport part sans énoncé et
-- l'élève ne le voit jamais à l'écran. Vrai par défaut : rien ne change pour
-- qui n'a pas choisi.
--
-- **Ajoute** une colonne : le code en ligne n'en voit rien.

ALTER TABLE colles_voies ADD COLUMN IF NOT EXISTS enonces boolean NOT NULL DEFAULT true;
