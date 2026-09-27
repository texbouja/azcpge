-- 0058 — « Ma semaine » (chantier 0.22, lot 3.1).
--
-- **Sadik, 27 sept.** : dans *Le temps*, ce que le professeur assure la
-- semaine — cours, préparations, colles, DS —, son agenda à lui et non celui
-- de sa classe. L'écran ne lit que la personne qui demande : il s'ouvre au
-- professeur, en lecture.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'ma_semaine', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
