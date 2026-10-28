-- 0154 — *Mon TIPE*, l'écran de l'élève (chantier 0.90.3, lot 3).
--
-- L'élève avait *Suivi des élèves*, l'écran de la direction et des
-- encadrants, réduit à sa seule carte. Il a désormais le sien, aux mêmes
-- actions : il lit et écrit sa carte. Les routes du suivi s'ouvrent par
-- l'un ou l'autre écran.
--
-- **Additive**, passée avant la bascule. Le retrait de l'élève de
-- *Suivi des élèves* vient après, dans sa propre migration.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve', 'mon_tipe', 'consulter', 'lecture'),
  ('eleve', 'mon_tipe', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
