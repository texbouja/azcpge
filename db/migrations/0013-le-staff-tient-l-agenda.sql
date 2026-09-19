-- 0013 — Le staff tient aussi l'agenda.
--
-- **Précision de Sadik, 19 sept. :** l'édition du temps est l'affaire de
-- `staff` et `superStaff`, « les responsables des données temporelles ». Les
-- autres rôles consultent.
--
-- Le lot 3 avait donné l'emploi du temps au staff et gardé l'agenda pour le
-- seul superStaff : une coupure qui ne correspond à rien du métier. Qui pose
-- les grilles pose aussi les vacances et les concours blancs.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('staff', 'agenda', 'ecrire', 'ecriture')
ON CONFLICT DO NOTHING;
