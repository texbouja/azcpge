-- 0080 — L'absence quitte l'évaluation (chantier 0.22, lot 7.1).
--
-- **Destructive, seule dans son passage**, après la bascule du code qui
-- l'ignore. Sauvegarde de `migrer-sis` d'abord.
--
-- L'absence à une colle est l'appel de sa séance, dans *Absences* du SIS
-- (Sadik, 30 sept.) : la colonne ne disait plus rien. Aucune évaluation
-- ne la portait à vrai au moment du retrait.

ALTER TABLE colles_evaluations DROP COLUMN IF EXISTS absent;
