-- **La grille de colle retirée** (Sadik, 25 nov. 2026 : « il n'est pas
-- possible de supprimer une grille de notation des colles »).
--
-- Une grille qui porte des notes ne s'efface pas : les colles qu'elle a
-- notées la gardent. Retirée, elle quitte les Paramètres et le choix des
-- colleurs. Additive : vide pour toutes, rien ne change pour ce qui existe.
ALTER TABLE colles_grilles ADD COLUMN IF NOT EXISTS retiree_le timestamptz;
