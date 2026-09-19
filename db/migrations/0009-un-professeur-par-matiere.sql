-- 0009 — Un professeur par matière et par classe.
--
-- **Règle du métier, arbitrée par Sadik le 19 sept. :** jamais deux
-- professeurs d'une même matière dans une même classe. Si un centre pratique
-- le partage — un pour le cours, un autre pour les TD —, la réponse sera des
-- **sous-matières** (`maths-cours`, `maths-td`), que la liste des matières
-- accueille déjà puisqu'elle est extensible sans déploiement.
--
-- **Pourquoi l'écrire ici plutôt que s'en remettre à l'usage.** Cette règle
-- n'est pas une convention : c'est elle qui rend le professeur d'une séance
-- *déductible* de sa classe et de sa matière, et qui permettra à l'emploi du
-- temps de ne citer que la matière (chantier 0.03). Une règle qui porte une
-- déduction et qui n'est pas tenue par la base se brise en silence — et la
-- déduction se met alors à désigner quelqu'un au hasard.
--
-- Elle tenait déjà 67 fois sur 68. L'exception était un reliquat de l'an
-- passé : TIGHIOUART gardait la physique de MPSI1, que HIBATOUALLAH a reprise
-- cette année, tandis que MPSI4 n'avait aucun professeur de physique. Les deux
-- anomalies n'en faisaient qu'une, et se sont corrigées ensemble.
--
-- L'unicité porte aussi sur l'année : un professeur change, la règle vaut pour
-- chaque année séparément et n'empêche pas de relire le passé.

CREATE UNIQUE INDEX IF NOT EXISTS affectations_un_professeur
  ON affectations (classe_id, matiere_id, annee);
