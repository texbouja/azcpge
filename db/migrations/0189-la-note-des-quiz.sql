-- **La note des quiz** (chantier 0.68.2, Sadik, 18 nov. 2026).
--
-- Chaque question d'un quiz pèse ses points (dans la définition) ; une copie
-- garde les points obtenus, le barème, et le détail question par question,
-- pour le rapport du professeur. La note sur 20 reste dans `note`.
-- Additive : les copies rendues avant gardent leur note ; aucune à ce jour.
ALTER TABLE formulaires_reponses ADD COLUMN IF NOT EXISTS points numeric(7,2);
ALTER TABLE formulaires_reponses ADD COLUMN IF NOT EXISTS bareme numeric(7,2);
ALTER TABLE formulaires_reponses ADD COLUMN IF NOT EXISTS detail jsonb;
