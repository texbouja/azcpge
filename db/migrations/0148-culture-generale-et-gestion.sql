-- 0148 — Culture générale ; Gestion et management (Sadik, 27 oct. 2026).
--
-- Deux matières de plus. Elles ne s'enseignent qu'en ECS, mais rien ne le
-- dit ici, et aucun code ne doit le dire : une matière n'appartient à
-- aucune filière ; ce sont les classes, leurs professeurs et leurs grilles
-- qui la retiennent.
--
-- **Additive**, sans bascule.

INSERT INTO matieres (id, nom, nom_court, rang) VALUES
  ('culture_generale',      'Culture générale',      'Culture G.', 110),
  ('gestion_et_management', 'Gestion et management', 'Gestion',    120)
ON CONFLICT (id) DO NOTHING;
