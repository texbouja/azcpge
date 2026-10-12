-- 0130 — L'épingle et la retouche des annonces (chantier 0.34.3, lot 1).
--
-- Le superStaff épingle une annonce : elle passe en tête du mur. Le mur
-- garde qui l'a épinglée et quand ; désépinglée, les deux redeviennent
-- nuls. Une annonce modifiée par son auteur porte l'heure de sa retouche.
--
-- **Le droit `tenir_le_mur`** : épingler, et retirer toute annonce.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_annonces
  ADD COLUMN IF NOT EXISTS epinglee_le  timestamptz,
  ADD COLUMN IF NOT EXISTS epinglee_par text,
  ADD COLUMN IF NOT EXISTS modifiee_le  timestamptz;

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'lms', 'tenir_le_mur', 'ecriture')
ON CONFLICT DO NOTHING;
