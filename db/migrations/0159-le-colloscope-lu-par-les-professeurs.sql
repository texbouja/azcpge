-- 0159 — Le colloscope lu par les professeurs (chantier 0.22.11).
--
-- L'avis d'un colloscope publié est un lien vers le colloscope de la
-- classe, filtré sur le colleur (Sadik, 30 oct.) : le professeur doit
-- pouvoir l'ouvrir. En lecture : l'écran n'offre l'écriture qu'à qui la
-- tient.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'colloscope', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
