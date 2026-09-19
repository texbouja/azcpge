-- 0012 — Le staff met en place les emplois du temps.
--
-- **Décision de Sadik, 19 sept. :** « staff et superStaff voient tous les
-- emplois du temps […] et en principe ils sont les responsables de la mise en
-- place, donc ils éditent aussi. Sinon d'où viendraient les emplois du temps,
-- certainement pas par dev. »
--
-- L'argument tranche le doute : une fonction que seule une migration sait
-- remplir n'est pas une fonction, c'est une dette. Le staff éditait déjà les
-- inscriptions en lecture seule par prudence ; ici, la prudence produirait un
-- écran que personne ne peut servir.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('staff', 'edt', 'ecrire', 'ecriture')
ON CONFLICT DO NOTHING;
