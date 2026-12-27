-- 0223 — Le scan en double (chantier 0.99, lot 16 ; Sadik, 27 déc. 2026).
--
-- Un correcteur redépose parfois, par l'import, le scan d'une copie déjà
-- au relevé — souvent avec raison : des pages manquaient. La tâche le
-- corrige, reconnaît l'élève, et ne remplace rien d'elle-même : elle note
-- ici la copie qu'il double, et la note qu'il donnerait. Le correcteur
-- choisit alors, depuis la publication, de remplacer la copie (le dépôt
-- reçoit `remplace`, et la correction faite se pose telle quelle) ou de
-- retirer le scan.
--
-- **Additive** : deux colonnes vides. Elle passe avant la bascule qui s'en sert.

ALTER TABLE copies_deposees
  ADD COLUMN IF NOT EXISTS doublon_de text REFERENCES copies_corrigees(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS doublon_note numeric(6, 2);
