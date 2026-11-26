-- **La grille de coefficients du conseil** (0.04.13, lot 3 ; Sadik, 26 nov.
-- 2026 : « sélecteur de grille qui s'applique quel que soit le mode »).
--
-- Choisir une grille la recopie dans l'en-tête du conseil, comme avant
-- (règle 12) ; le conseil retient désormais laquelle, pour que le sélecteur
-- la montre. Additive : vide pour tous ; une grille effacée laisse l'en-tête.
ALTER TABLE conseils ADD COLUMN IF NOT EXISTS bareme_id text REFERENCES baremes(id) ON DELETE SET NULL;
