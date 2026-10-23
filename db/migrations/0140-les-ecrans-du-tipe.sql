-- 0140 — Les écrans du TIPE (chantier 0.90, lots 4 et 6).
--
-- *Encadrement* : la direction et l'administration l'écrivent ; la
-- scolarité le lit.
--
-- *Suivi des élèves* : la direction et l'administration tranchent les
-- demandes ; la scolarité lit ; l'encadrant lit ses élèves ; l'élève écrit
-- sa carte (titre, pièces, demande). Ce que chacun y voit se décide dans la
-- route (`lib/sis/tipe-regard.ts`), non ici.
--
-- **Additive.** Les écrans n'apparaissent qu'avec ces lignes : elles se
-- passent une fois les écrans en ligne, pas avant.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'tipe_encadrement', 'consulter', 'lecture'),
  ('admin',      'tipe_encadrement', 'ecrire',    'ecriture'),
  ('superStaff', 'tipe_encadrement', 'consulter', 'lecture'),
  ('superStaff', 'tipe_encadrement', 'ecrire',    'ecriture'),
  ('staff',      'tipe_encadrement', 'consulter', 'lecture'),
  ('admin',      'tipe_suivi',       'consulter', 'lecture'),
  ('admin',      'tipe_suivi',       'trancher',  'ecriture'),
  ('superStaff', 'tipe_suivi',       'consulter', 'lecture'),
  ('superStaff', 'tipe_suivi',       'trancher',  'ecriture'),
  ('staff',      'tipe_suivi',       'consulter', 'lecture'),
  ('tutor',      'tipe_suivi',       'consulter', 'lecture'),
  ('eleve',      'tipe_suivi',       'consulter', 'lecture'),
  ('eleve',      'tipe_suivi',       'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
