-- 0216 — La livraison par le SIS retirée (chantier 0.99, lot 5 ; Sadik,
-- 23 déc. 2026).
--
-- Le correcteur tient son relevé dans la publication du devoir et le livre
-- lui-même (0215) : l'écran *Corrections* du SIS, la note validée et la
-- livraison dans `notes` n'ont plus d'usage. Aucune copie n'avait été
-- validée ni livrée.
--
-- **Destructive** : elle passe après la bascule du code qui ne lit plus ces
-- colonnes, jamais avec elle.

DELETE FROM rbac_ecrans WHERE ecran = 'corrections';

DROP INDEX IF EXISTS copies_corrigees_unique;
ALTER TABLE copies_corrigees
  DROP COLUMN IF EXISTS devoir_id,
  DROP COLUMN IF EXISTS valeur,
  DROP COLUMN IF EXISTS validee_le,
  DROP COLUMN IF EXISTS livree_le;
ALTER TABLE copies_corrigees ALTER COLUMN publication_id SET NOT NULL;
