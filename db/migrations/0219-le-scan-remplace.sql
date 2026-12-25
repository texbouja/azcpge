-- 0219 — Le scan remplacé (chantier 0.99, lot 10 ; Sadik, 25 déc. 2026).
--
-- Un scan corrigé peut avoir à se refaire : une page oubliée, un livret
-- complété, des pages rescannées. Le correcteur dépose le nouveau scan sur
-- la copie corrigée elle-même ; le dépôt garde la copie qu'il remplace,
-- que la tâche recorrige à sa place, pour le même élève.
--
-- **Additive** : une colonne vide. Elle passe avant la bascule qui s'en sert.

ALTER TABLE copies_deposees
  ADD COLUMN IF NOT EXISTS remplace text REFERENCES copies_corrigees(id) ON DELETE SET NULL;
