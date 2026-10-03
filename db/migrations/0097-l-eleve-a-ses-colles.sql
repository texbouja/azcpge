-- 0097 — L'élève a son écran Colles (chantier 0.22.2, lot 1).
--
-- Sa semaine de colles et l'historique de ses résultats vivent au SIS : c'est
-- de la scolarité. *Mes colles* du LMS lui montrait l'une et rien de
-- l'autre ; l'écran Colles de la classe (0081) n'est pas le sien.
--
-- **Additive**, passée avant la bascule.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve', 'mes_colles', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
