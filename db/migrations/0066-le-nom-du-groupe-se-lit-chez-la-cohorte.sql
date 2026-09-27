-- 0066 — Le nom d'un groupe se lit chez sa cohorte (chantier 0.14, lot 7).
--
-- La rotation, les séances, les règles et les rattrapages portaient le nom
-- du groupe (`G3`) à côté de sa cohorte : une valeur recopiée d'une autre
-- ligne. Le code ne l'écrit plus ; la rotation l'exigeait (`NOT NULL`).
--
-- Relevé avant : chaque nom a sa cohorte, et c'est la même (0 écart sur la
-- rotation, les séances de colle et de TP, les règles ; 0 rattrapage par
-- nom seulement).
--
-- **Non destructive**, passée avant la bascule ; 0067 retire les noms.

ALTER TABLE colles_rotation ALTER COLUMN groupe DROP NOT NULL;
