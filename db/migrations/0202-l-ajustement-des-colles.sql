-- **L'ajustement des colles a son écran** (0.22.21 ; Sadik, 11 déc. 2026 :
-- « ne doit être accessible en écriture qu'à la direction et en lecture aux
-- enseignants »). Il vivait sous `parametres`, à la direction seule.
--
-- La direction (et sisadmin@, qui voit ce que voit la direction — 0109)
-- l'écrit ; les enseignants et la scolarité le lisent. L'ancien code ignore
-- ces lignes : la migration se pose avant la bascule.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'colles_ajustement', 'consulter', 'lecture'),
  ('superStaff', 'colles_ajustement', 'ecrire',    'ecriture'),
  ('admin',      'colles_ajustement', 'consulter', 'lecture'),
  ('admin',      'colles_ajustement', 'ecrire',    'ecriture'),
  ('staff',      'colles_ajustement', 'consulter', 'lecture'),
  ('tutor',      'colles_ajustement', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
