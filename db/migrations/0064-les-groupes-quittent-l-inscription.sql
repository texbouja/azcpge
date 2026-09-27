-- 0064 — Les groupes quittent l'inscription (chantier 0.14, lot 7).
--
-- **Sadik, 27 sept.** : la refactorisation n'est pas finie tant que les
-- groupes de colle et de TP restent dans l'inscription. Ils sont des
-- cohortes ; la classe est l'inscription, sans activité.
--
-- **Les vues perdent leur repli.** Relevé avant cette migration : aucun
-- groupe porté par l'inscription n'est absent des cohortes, aucune ligne de
-- la vue ne passe par le repli, aucun groupe ne diffère entre les deux.
--
-- **Non destructive** : les colonnes restent jusqu'à 0065, qui les retire
-- seule dans son passage, après la bascule du code qui ne les lit plus.

CREATE OR REPLACE VIEW groupes_de_serie AS
  SELECT s.nature, c.annee, cc.classe_id, m.personne_id, c.nom AS groupe, c.id AS cohorte_id
  FROM cohortes c
  JOIN cohortes_series s ON s.id = c.serie_id AND s.nature IN ('colle', 'tp', 'simulation')
  JOIN cohortes_membres m ON m.cohorte_id = c.id
  JOIN cohortes_classes cc ON cc.cohorte_id = c.id
  JOIN inscriptions i ON i.personne_id = m.personne_id AND i.classe_id = cc.classe_id AND i.annee = c.annee;
