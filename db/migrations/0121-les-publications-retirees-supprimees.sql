-- 0121 — Les publications retirées, supprimées (chantier 0.20.2, lot 2).
--
-- *Retirer* laissait la publication dans la liste, grisée ; elle se
-- supprime désormais (lot 1). Celles retirées avant sont supprimées comme
-- si elles l'avaient été (Sadik, 10 oct.) : leurs dossiers, déjà fermés aux
-- lecteurs, restent à leurs auteurs dans Files. Leurs discussions partent
-- avec elles ; classes, cohortes, droits et pièces suivent la ligne.
--
-- **Destructive** : passée après le déploiement du lot 1, qui ne retire plus.

DELETE FROM fils
 WHERE nature = 'publication'
   AND objet_id IN (SELECT id FROM lms_publications WHERE retiree_le IS NOT NULL);

DELETE FROM lms_publications WHERE retiree_le IS NOT NULL;
