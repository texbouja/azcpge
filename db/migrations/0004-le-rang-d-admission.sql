-- 0004 — Le rang au concours d'accès au centre.
--
-- **Ce n'est pas ce que portait `inscriptions.rang_concours`.** Cette
-- colonne-là n'admet que `3/2`, `5/2`, `7/2` — la notation française de la
-- tentative au concours des grandes écoles, en fin de prépa. Elle est vide sur
-- les 195 inscriptions : elle n'a jamais servi.
--
-- Le centre fait passer un **concours d'accès**, que tous les candidats
-- passent. Le rang qui en sort :
--
--   * appartient à la **personne**, pas à une inscription annuelle — un
--     candidat n'a pas encore d'inscription, et c'est précisément lui qui en
--     porte un ;
--   * **survit** à l'inscription qu'il a causée, et l'explique.
--
-- Il entre donc comme **champ du centre**, au même titre que la moyenne du
-- bac : même nature, même portée, même fenêtre de saisie — et extensible sans
-- redéploiement, ce qu'une colonne ne serait pas.
--
-- `inscriptions.rang_concours` n'est pas supprimée ici : retirer une colonne
-- est destructeur et mérite son propre passage (règle AGENTS). Elle cesse
-- simplement d'être montrée.

INSERT INTO attributs_definitions (id, nom, libelle, type, portee) VALUES
  ('rang_admission', 'rang_admission', 'Rang au concours d''accès', 'nombre', 'eleve')
ON CONFLICT (id) DO NOTHING;
