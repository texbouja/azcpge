-- 0109 — `sisadmin` voit ce que voit la direction (chantier 0.02.7, lot 2).
--
-- FOUNDATIONS, décision 8, amendée le 4 oct. 2026 : l'administrateur voit
-- pour corriger. `admin` avait déjà les écrans de la direction, sauf quatre ;
-- il les reçoit, aux droits du `superStaff`.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin', 'cohortes',        'consulter', 'lecture'),
  ('admin', 'cohortes',        'ecrire',    'ecriture'),
  ('admin', 'colloscope',      'consulter', 'lecture'),
  ('admin', 'colloscope',      'ecrire',    'ecriture'),
  ('admin', 'grille_colles',   'consulter', 'lecture'),
  ('admin', 'grille_colles',   'ecrire',    'ecriture'),
  ('admin', 'rapports_colles', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
