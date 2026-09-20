-- 0020 — L'appel devient l'absence, et la justification se sépare du constat.
--
-- **L'écran change de nom parce qu'il change d'objet.** L'appel n'était qu'un
-- geste : cocher les absents d'une séance. Ce que le centre regarde, c'est
-- l'absence — ce qu'elle devient, qui en décide, et sous quel délai. L'appel
-- reste, mais comme une action *dans* cet écran, plus comme l'écran lui-même.
--
-- **Et deux actions au lieu d'une**, parce qu'elles ne vont pas aux mêmes
-- rôles :
--
--   `appeler`   — constater. Le professeur, devant sa classe.
--   `justifier` — décider du statut. **La scolarité, et elle seule** : un
--                 professeur qui justifierait l'absence de son propre cours
--                 serait juge et partie.
--
-- Cela déplace un droit : le `staff` ne pouvait jusqu'ici que *lire* l'appel.
-- Il justifie désormais, et c'est son métier.

ALTER TABLE presences ADD COLUMN IF NOT EXISTS date_justificatif date;

COMMENT ON COLUMN presences.date_justificatif IS
  'La date que porte le justificatif — un certificat du 12 remis le 15. Se '
  'saisit, et ne se confond pas avec justifiee_le, qui est l''instant où la '
  'scolarité a tranché.';

-- Le vocabulaire des écrans suit l'écran : l'ancien nom part avec ses lignes.
DELETE FROM rbac_ecrans WHERE ecran = 'appel';

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'absences', 'consulter', 'ecriture'),
  ('superStaff', 'absences', 'consulter', 'lecture'),
  ('staff',      'absences', 'consulter', 'lecture'),
  ('tutor',      'absences', 'consulter', 'lecture'),
  -- **L'élève voit les siennes.** C'est la règle qu'on lui applique ; il a le
  -- droit de savoir ce qu'elle a compté, et sous quel délai.
  ('eleve',      'absences', 'consulter', 'lecture'),

  ('admin',      'absences', 'appeler',   'ecriture'),
  ('superStaff', 'absences', 'appeler',   'ecriture'),
  ('tutor',      'absences', 'appeler',   'ecriture'),

  ('admin',      'absences', 'justifier', 'ecriture'),
  ('superStaff', 'absences', 'justifier', 'ecriture'),
  ('staff',      'absences', 'justifier', 'ecriture')
ON CONFLICT DO NOTHING;
