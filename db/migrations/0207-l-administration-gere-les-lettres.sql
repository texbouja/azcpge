-- 0207 — L'administration gère les lettres de recommandation comme la
-- direction (chantier 0.97 ; Sadik, 12 déc. 2026) : modèles, organismes,
-- établissements, demandes, réponses à la place de l'enseignant.
--
-- Le code lit la vue direction de l'action `ecrire` : aucune bascule n'est
-- nécessaire.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('staff', 'recommandations', 'ecrire', 'ecriture')
ON CONFLICT DO NOTHING;
