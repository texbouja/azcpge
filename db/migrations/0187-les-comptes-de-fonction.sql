-- **Les comptes de fonction** (chantier 0.15.8).
--
-- L'écran `mur_formulaires` : une action par catégorie des formulaires du
-- Mur. La lire, c'est voir les formulaires publiés de la catégorie et leurs
-- résultats, et les exporter. Qui tient le Mur (`lms` / `tenir_le_mur`) les
-- écrit déjà ; cette ligne ouvre la lecture à une fonction, et rien d'autre.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('fonction-restauration', 'mur_formulaires', 'restauration', 'lecture')
ON CONFLICT DO NOTHING;
