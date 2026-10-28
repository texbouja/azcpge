-- 0155 — L'élève quitte *Suivi des élèves* (chantier 0.90.3, lot 4).
--
-- Il a *Mon TIPE* (0154), en ligne depuis la bascule du 28 oct. ; *Suivi
-- des élèves* reste à la direction et aux encadrants. Les routes du suivi
-- s'ouvrent par l'un ou l'autre écran : rien ne se ferme pour lui.
--
-- Passée **après** la bascule.

DELETE FROM rbac_ecrans WHERE role = 'eleve' AND ecran = 'tipe_suivi';
