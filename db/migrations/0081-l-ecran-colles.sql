-- 0081 — L'écran Colles a son droit (chantier 0.22, recette du lot 10).
--
-- Il s'ouvrait par `notes/consulter`, que l'élève détient pour ses propres
-- notes : l'écran paraissait dans son menu, vide. L'écran Colles est celui
-- de la classe ; l'élève lit ses colles sur sa fiche. Qui tient ou enseigne
-- une classe l'ouvre, et lui seul.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor',      'colles', 'consulter', 'lecture'),
  ('staff',      'colles', 'consulter', 'lecture'),
  ('superStaff', 'colles', 'consulter', 'lecture'),
  ('admin',      'colles', 'consulter', 'ecriture')
ON CONFLICT DO NOTHING;
