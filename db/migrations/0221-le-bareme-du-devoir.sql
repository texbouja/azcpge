-- 0221 — Le barème du devoir (chantier 0.99, lot 14 ; Sadik, 27 déc. 2026).
--
-- Le total des points d'un devoir vient de son document ; les correcteurs
-- peuvent le changer pour le calcul de la note sur 20, qui ne s'en sert
-- que sans fourchette entière. Vide, le barème du document tient.
--
-- **Additive** : une colonne vide. Elle passe avant la bascule qui s'en sert.

ALTER TABLE fourchettes_des_copies
  ADD COLUMN IF NOT EXISTS bareme numeric(6, 2);
