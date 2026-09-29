-- 0078 — La reprise de la direction (Sadik, 29 sept. 2026).
--
-- **Seule dans son passage**, après 0077 et la bascule du code qui lit le
-- rôle au statut. Sauvegarde de `migrer-sis` d'abord.
--
-- Les membres que `parametres.fonctions` nommait `superStaff` passent au
-- statut `direction` ; ceux qu'elle nommait `staff` sont déjà
-- d'*Administration*, qui porte `staff`. La table dit alors ce que le statut
-- dit : elle part, pour qu'il n'y ait plus deux vérités sur un rôle.

UPDATE personnes p
SET statut = 'direction'
FROM parametres f
WHERE f.cle = 'fonctions'
  AND (f.valeur::jsonb ->> split_part(lower(p.email), '@', 1)) = 'superStaff';

DELETE FROM parametres
WHERE cle = 'fonctions'
  AND NOT EXISTS (
    SELECT 1
    FROM jsonb_each_text(valeur::jsonb) f
    JOIN personnes p ON split_part(lower(p.email), '@', 1) = f.key
    WHERE (f.value = 'superStaff' AND p.statut <> 'direction')
       OR (f.value = 'staff' AND p.statut <> 'administration')
       OR f.value NOT IN ('staff', 'superStaff')
  );
