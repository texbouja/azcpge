-- 0005 — Le statut de cursus se nomme par ce qu'il est.
--
-- `inscriptions.rang_concours` ne portait pas un rang. Son vocabulaire —
-- `3/2`, `5/2`, `7/2` — qualifie **la deuxième année** : qui la fait pour la
-- première fois est `3/2`, pour la deuxième `5/2`, pour la troisième `7/2`.
-- C'est un statut de cursus, pas un classement. Le rang, lui, est celui du
-- concours d'accès au centre, et il appartient à la personne (migration 0004).
--
-- **`1/2` ne se stocke pas.** Les classes portent leur année de cycle — MPSI
-- et ECS1 en première, MP et ECS2 en seconde. Qui est inscrit dans une classe
-- de première année est `1/2` par construction ; et **on ne double pas la
-- première année en CPGE** — on passe, ou l'on s'en va — donc le cas ne peut
-- pas être ambigu. Le stocker serait se donner une seconde vérité, qui
-- divergerait de la classe le jour d'une réaffectation.
--
-- La colonne est donc **renommée, pas remplacée** : son vocabulaire était
-- juste, seul son nom mentait. Aucune donnée n'est perdue — elle est vide sur
-- les 195 inscriptions, faute d'avoir jamais pu vouloir dire quelque chose.

ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_rang_concours;
ALTER TABLE inscriptions RENAME COLUMN rang_concours TO statut_cursus;

ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_statut_cursus_valide;
ALTER TABLE inscriptions ADD CONSTRAINT inscriptions_statut_cursus_valide
  CHECK (statut_cursus IS NULL OR statut_cursus IN ('3/2', '5/2', '7/2'));
