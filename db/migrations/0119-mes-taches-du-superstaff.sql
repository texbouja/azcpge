-- 0119 — *Mes tâches* au superstaff (chantier 0.33, lot 3).
--
-- Le superstaff décide chaque semaine qui passe les simulations, au plus
-- tard le samedi 14 h (Sadik, 9 oct.) : la tâche *Programme des
-- simulations* l'attend dans *Mes tâches*, qu'il n'avait pas.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'taches', 'consulter', 'lecture'),
  ('superStaff', 'taches', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
