-- 0077 — La direction, un statut à part (Sadik, 29 sept. 2026).
--
-- Le rôle d'un compte se lit désormais à l'écran d'inscription : *Direction*
-- porte `superStaff`, comme *Administration* porte `staff` et *Enseignants*
-- `tutor`. Les membres de la direction sortent d'*Administration* — un écran
-- à eux, où seul l'administrateur applicatif inscrit.
--
-- **Additive** : élargir le vocabulaire n'invalide aucune ligne. La reprise
-- des deux membres de la direction, et le retrait de `parametres.fonctions`
-- devenu redondant, passent après la bascule (0078), seuls.

ALTER TABLE personnes DROP CONSTRAINT IF EXISTS personnes_statut_valide;
ALTER TABLE personnes ADD CONSTRAINT personnes_statut_valide
  CHECK (statut IN ('candidat', 'eleve', 'ancien', 'enseignant', 'administration', 'direction'));
