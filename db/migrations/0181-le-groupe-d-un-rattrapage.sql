-- 0181 — Le groupe d'un rattrapage a sa nature (chantier 0.22.16, lot 3).
--
-- Les élèves nommés d'un rattrapage sont réunis dans une série à lui. De
-- nature `colle`, et liés à leur classe pour que le colleur tienne l'appel,
-- ces groupes passaient pour le groupe de colle des élèves : le colloscope
-- (*Par élève*) montrait « Rattr. … » à la place de G2, sans colle. Une
-- nature `rattrapage` les tient hors de tout ce qui lit les groupes G ; elle
-- ouvre au colleur ce que `colle` ouvre : l'appel, la fiche des élèves.
--
-- **Ajoute** une nature et ses droits, puis range les séries des rattrapages.
-- Le code en ligne cherche encore une série `colle` : republier un rattrapage
-- avant la bascule qui suit en créerait une. La bascule suit aussitôt.

INSERT INTO cohortes_natures (id, officielle, evaluee, droit_membres, droit_animateurs)
VALUES ('rattrapage', true, true, 'commenter', 'editer')
ON CONFLICT (id) DO NOTHING;

INSERT INTO rbac_cohortes (nature, qualite, ecran, action, etendue)
SELECT 'rattrapage', qualite, ecran, action, etendue FROM rbac_cohortes WHERE nature = 'colle'
ON CONFLICT DO NOTHING;

UPDATE cohortes_series SET nature = 'rattrapage'
WHERE nature = 'colle' AND libelle LIKE 'Rattrapage %';
