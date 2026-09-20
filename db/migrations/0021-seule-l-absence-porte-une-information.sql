-- 0021 — Seule l'absence entre dans la base.
--
-- **La règle vient du chantier 0.03** : « on ne se prononce pas sur chaque
-- élève — présent est l'état courant, seul l'absent se note ». Trente cases à
-- cocher pour trois absents, ce serait vingt-sept gestes inutiles.
--
-- Le code l'applique depuis : il n'écrit que `absent`. Mais la base portait
-- encore **58 lignes `present`**, reprises de cpgesis, qui n'ont jamais été
-- nettoyées.
--
-- **Elles ne portent aucune information.** Ce qu'elles semblent dire — « l'appel
-- a été fait pour cette séance » — est déjà dit, et mieux, par
-- `seances.appel_le` : vérifié, les deux séances concernées la portent toutes
-- les deux. Une présence enregistrée est donc une valeur recopiée d'une autre
-- ligne, ce que la règle du projet interdit.
--
-- **Et la règle passe de la vigilance à la contrainte.** Tant qu'une colonne
-- accepte `present`, quelqu'un finira par en écrire un — et les comptes
-- d'absences, qui filtrent sur `absent`, deviendraient faux sans que rien ne
-- le signale.

DELETE FROM presences WHERE presence <> 'absent';

ALTER TABLE presences DROP CONSTRAINT IF EXISTS presences_presence_valide;
ALTER TABLE presences ADD CONSTRAINT presences_presence_valide
  CHECK (presence = 'absent');

-- La colonne ne portant plus qu'une valeur, elle cesse d'être une saisie.
ALTER TABLE presences ALTER COLUMN presence SET DEFAULT 'absent';

COMMENT ON COLUMN presences.presence IS
  'Toujours « absent » : une présence ne se note pas, elle est l''état courant. '
  'La colonne survit à sa contrainte pour que le retrait se fasse en deux '
  'passes — code d''abord, schéma ensuite.';
