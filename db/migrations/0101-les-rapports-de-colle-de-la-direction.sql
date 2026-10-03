-- 0101 — Les rapports de colle de la direction (chantier 0.22.2, lot 6).
--
-- La direction collecte les rapports de toutes les colles, dès leur
-- validation, énoncés compris, et les imprime. Son écran à elle. Pas
-- l'administration : elle administre, elle ne lit pas (FOUNDATIONS, 8).
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'rapports_colles', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
