-- 0145 — La direction traite les réclamations (chantier 0.23.2).
--
-- Elle ne faisait que les lire (0084) : ni réponse ni clôture. Sadik,
-- 25 oct. 2026 : une réclamation ne doit pas passer inaperçue, et la
-- direction doit pouvoir y répondre et la clore, comme l'administration.
--
-- **L'administration a *Mes tâches*** : les réclamations ouvertes s'y
-- montrent à qui les traite, et `staff` n'y avait pas accès.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'reclamations', 'traiter',   'ecriture'),
  ('staff',      'taches',       'consulter', 'lecture'),
  ('staff',      'taches',       'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
