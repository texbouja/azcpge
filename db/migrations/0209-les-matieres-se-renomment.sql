-- **Les matières se renomment et s'ajoutent** (0.02.11 ; Sadik, 16 déc.
-- 2026 : un réglage de la direction).
--
-- `cle` fige la clé des groupes du LMS au premier renommage : les groupes
-- Stalwart (`maths-mpsi`) et les dossiers des espaces communs dérivent du nom
-- court, et le changer les aurait défaits. Vide, le nom court en tient lieu.
--
-- L'écran `matieres` : la direction et sisadmin@ (qui voit ce que voit la
-- direction — 0109) l'écrivent.
--
-- **Additive** : l'ancien code ignore la colonne et les lignes ; la migration
-- se pose avant la bascule.
ALTER TABLE matieres ADD COLUMN IF NOT EXISTS cle text;

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'matieres', 'consulter', 'lecture'),
  ('superStaff', 'matieres', 'ecrire',    'ecriture'),
  ('admin',      'matieres', 'consulter', 'lecture'),
  ('admin',      'matieres', 'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
