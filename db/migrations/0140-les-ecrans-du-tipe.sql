-- 0140 — Les écrans du TIPE (chantier 0.90, lot 4).
--
-- *Encadrement* : la direction et l'administration l'écrivent ; la
-- scolarité le lit.
--
-- **Additive.** L'écran n'apparaît qu'avec ces lignes : elles se passent
-- une fois l'écran en ligne, pas avant.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'tipe_encadrement', 'consulter', 'lecture'),
  ('admin',      'tipe_encadrement', 'ecrire',    'ecriture'),
  ('superStaff', 'tipe_encadrement', 'consulter', 'lecture'),
  ('superStaff', 'tipe_encadrement', 'ecrire',    'ecriture'),
  ('staff',      'tipe_encadrement', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
