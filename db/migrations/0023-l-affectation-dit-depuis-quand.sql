-- 0023 — L'affectation dit depuis quand, et ce que la direction a voulu
-- (chantier 0.04, règles 22 et 23).
--
-- Une affectation disait *qui enseigne quoi, où, quelle année*. Il lui
-- manquait **depuis quand** — et sans cette date, la clause de la règle 23
-- n'aurait rien à ouvrir.
--
-- Le raisonnement tient en trois pas. L'accès à une classe suit le lien
-- (règle 21) ; transférer la classe transfère donc l'accès (règle 22) ; mais
-- qui reprend une classe en cours d'année **ne voit pas d'office** ce qui
-- précède son arrivée. Sans frontière, il n'y aurait rien à donner puisque
-- tout serait déjà ouvert.
--
-- **Une date sur l'affectation suffit.** Il n'y a pas besoin de garder celle
-- du sortant : la trace de son retrait en dit assez.

ALTER TABLE affectations ADD COLUMN depuis date;

-- **Ce qui existe a commencé à la rentrée**, et c'est vrai : ces affectations
-- viennent de la reprise, aucune n'est un remplacement en cours d'année. Une
-- date inventée plus tard aurait ouvert une frontière là où il n'y en a pas.
UPDATE affectations
   SET depuis = (split_part(annee, '-', 1) || '-09-01')::date
 WHERE depuis IS NULL;

ALTER TABLE affectations ALTER COLUMN depuis SET NOT NULL;

COMMENT ON COLUMN affectations.depuis IS
  'Le jour de prise de charge — date murale, jamais un instant. La rentrée '
  'pour qui était déjà là ; le jour du transfert pour qui reprend en cours '
  'd''année. C''est la frontière qu''ouvre notes_anterieures.';

-- **La clause ne s'ouvre pas toute seule : la direction la donne.** Par
-- défaut elle est fermée, et ce défaut-là n'invente rien — il dit l'état
-- ordinaire, où le professeur a suivi sa classe depuis la rentrée et n'a
-- aucun passé à rattraper.
ALTER TABLE affectations
  ADD COLUMN notes_anterieures boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN affectations.notes_anterieures IS
  'Vrai quand la direction a voulu que ce professeur lise aussi les notes '
  'd''avant sa prise de charge. C''est ce qui fait naître le lien '
  'enseigne_anterieur de rbac_liens.';
