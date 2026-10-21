-- 0137 — L'audimat (chantier 0.80, lot 1).
--
-- La fréquentation de la plateforme se lit par l'administrateur applicatif
-- et par les superStaff, et par personne d'autre (Sadik, 21 oct.). Il ne
-- s'y écrit rien.
--
-- **Additive.** L'écran n'apparaît qu'avec ces lignes : elles se passent
-- une fois l'écran en ligne (lot 4), pas avant.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'audimat', 'consulter', 'lecture'),
  ('superStaff', 'audimat', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
