-- 0206 — Les enseignants et les élèves entrent dans *Recommandations*
-- (chantier 0.97, lots 4 et 5).
--
-- L'enseignant répond aux demandes qui lui sont faites, écrit, remet et
-- rouvre ses lettres (`repondre`) ; l'élève demande et retire ses demandes
-- (`demander`). La route vérifie que la demande est la sienne. Seuls les
-- élèves de deuxième année demandent : la route le vérifie aussi.
--
-- **Se passe après la bascule** qui porte leurs vues (FOUNDATIONS : le code
-- qui tolère d'abord, puis la base).

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'recommandations', 'consulter', 'lecture'),
  ('tutor', 'recommandations', 'repondre',  'ecriture'),
  ('eleve', 'recommandations', 'consulter', 'lecture'),
  ('eleve', 'recommandations', 'demander',  'ecriture')
ON CONFLICT DO NOTHING;
