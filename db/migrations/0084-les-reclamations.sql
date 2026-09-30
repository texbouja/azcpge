-- 0084 — L'écran des réclamations (chantier 0.23, lot 3).
--
-- L'élève dépose une réclamation sur une absence ou une note à lui ; la
-- scolarité les lit, y répond et les clôt ; la direction les lit. Le
-- professeur n'en a pas : une réclamation va à la scolarité, jamais à lui
-- (Sadik, 30 sept.).
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve',      'reclamations', 'deposer',   'ecriture'),
  ('staff',      'reclamations', 'consulter', 'lecture'),
  ('staff',      'reclamations', 'traiter',   'ecriture'),
  ('superStaff', 'reclamations', 'consulter', 'lecture'),
  ('admin',      'reclamations', 'consulter', 'ecriture'),
  ('admin',      'reclamations', 'traiter',   'ecriture')
ON CONFLICT DO NOTHING;
