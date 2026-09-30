-- 0083 — Les membres des cohortes officielles commentent (chantier 0.23, lot 2).
--
-- Le droit « commenter » d'une activité (0.20.1, « à venir ») décide qui
-- écrit sous ses publications. Les natures officielles naissaient à
-- « lire » : les élèves d'un groupe de colle n'auraient pas commenté.
-- L'élève commente (Sadik, 30 sept.) : les natures officielles, et les
-- cohortes qui en sont nées sans qu'on ait choisi autrement, passent à
-- « commenter ». Qui veut fermer le fil règle le droit à « lire ».
--
-- Une mise à jour de données, pas de schéma ; le code qui la lit tolère les
-- deux valeurs. Passée après la bascule.

UPDATE cohortes_natures SET droit_membres = 'commenter'
  WHERE officielle AND droit_membres = 'lire';

UPDATE cohortes SET droit_membres = 'commenter'
  WHERE origine = 'officielle' AND droit_membres = 'lire';
