-- 0011 — L'appel se valide en un geste ; l'absence en est le détail.
--
-- **Décisions de Sadik, 19 sept. :**
--
-- 1. **On ne se prononce pas sur chaque élève.** Présent est l'état courant ;
--    seul l'absent se note. Trente cases à cocher pour trois absents, c'est
--    vingt-sept gestes inutiles et autant d'occasions de se tromper.
-- 2. **Un bouton de validation, et rien avant lui.** Une coche n'écrit pas :
--    sans ce bouton, chaque hésitation du professeur — cocher puis décocher —
--    laisserait sa trace en base. La feuille se tient à l'écran, elle part
--    d'un seul geste.
--
-- **D'où une marque sur la séance.** « Personne n'est noté absent » et
-- « l'appel n'a pas été fait » ne doivent pas se ressembler : sans elle, une
-- classe où le professeur n'a rien saisi se lirait comme une classe au
-- complet, et l'absence d'un élève disparaîtrait dans le silence d'un oubli.
-- C'est la validation qui pose cette marque, et c'est tout ce qu'elle est :
-- le moment où quelqu'un a répondu de la feuille.

ALTER TABLE seances ADD COLUMN IF NOT EXISTS appel_le  timestamptz;
ALTER TABLE seances ADD COLUMN IF NOT EXISTS appel_par text REFERENCES personnes (id);

-- Les 58 présences reprises de cpgesis sont toutes des `present` : l'ancien
-- système demandait bien les deux. Leur séance a donc eu son appel, au moment
-- où il a été constaté. On ne les convertit pas — elles sont l'histoire, et
-- l'histoire se lit telle qu'elle a eu lieu.
UPDATE seances s
SET appel_le = p.constatee_le, appel_par = p.constatee_par
FROM (
  SELECT seance_id, min(constatee_le) AS constatee_le, min(constatee_par) AS constatee_par
  FROM presences GROUP BY seance_id
) AS p
WHERE p.seance_id = s.id AND s.appel_le IS NULL;

CREATE INDEX IF NOT EXISTS seances_appel ON seances (classe_id, appel_le);

-- **Les écrans du temps, et qui les sert.** Mêmes deux plans que partout : ce
-- que l'application montre vit ici, ce que le compte peut dans l'annuaire est
-- porté par ses permissions `sys*`.
--
-- L'emploi du temps et l'agenda se consultent par tous — un élève a le droit
-- de savoir quand il a cours. L'appel s'écrit par qui enseigne : c'est lui qui
-- est devant la classe.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve',      'edt',    'consulter', 'lecture'),
  ('tutor',      'edt',    'consulter', 'lecture'),
  ('staff',      'edt',    'consulter', 'lecture'),
  ('superStaff', 'edt',    'consulter', 'lecture'),
  ('superStaff', 'edt',    'ecrire',    'ecriture'),
  ('admin',      'edt',    'consulter', 'ecriture'),
  ('admin',      'edt',    'ecrire',    'ecriture'),

  ('eleve',      'agenda', 'consulter', 'lecture'),
  ('tutor',      'agenda', 'consulter', 'lecture'),
  ('staff',      'agenda', 'consulter', 'lecture'),
  ('superStaff', 'agenda', 'consulter', 'lecture'),
  ('superStaff', 'agenda', 'ecrire',    'ecriture'),
  ('admin',      'agenda', 'consulter', 'ecriture'),
  ('admin',      'agenda', 'ecrire',    'ecriture'),

  ('tutor',      'appel',  'consulter', 'lecture'),
  ('tutor',      'appel',  'ecrire',    'ecriture'),
  ('staff',      'appel',  'consulter', 'lecture'),
  ('superStaff', 'appel',  'consulter', 'lecture'),
  ('superStaff', 'appel',  'ecrire',    'ecriture'),
  ('admin',      'appel',  'consulter', 'ecriture'),
  ('admin',      'appel',  'ecrire',    'ecriture')
ON CONFLICT DO NOTHING;
