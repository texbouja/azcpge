-- 0124 — *Soutien* retirée (chantier 0.20.3, lot 5).
--
-- Mal nommée (Sadik, 10 oct.) : les natures d'activité sont désormais
-- celles qui ont leur catégorie (0123). *Soutien* n'en a pas, ne porte
-- aucune activité, et sa seule série est vide.
--
-- **Destructive** : passée après le déploiement du lot 4. Rien ne se retire
-- si une cohorte porte encore la nature.

DELETE FROM cohortes_series s
 WHERE s.nature = 'soutien'
   AND NOT EXISTS (SELECT 1 FROM cohortes c WHERE c.serie_id = s.id);

DELETE FROM cohortes_natures n
 WHERE n.id = 'soutien'
   AND NOT EXISTS (SELECT 1 FROM cohortes_series s WHERE s.nature = n.id);
