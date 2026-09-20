-- 0028 — La trace porte le nom, pas la note (chantier 0.04, lot 3).
--
-- `notes.saisie_par` était `NOT NULL`. Résultat : un compte sans fiche au
-- centre — l'administration applicative en est un — ne pouvait **pas saisir**
-- une note, alors que le tableau des droits la lui accorde. Le refus tombait
-- après tous les autres contrôles, sur une règle qu'aucun plan n'a posée.
--
-- **La responsabilité nominative est ailleurs, et elle y était déjà** : dans
-- `traces`, en ajout seul, qui enregistre l'**adresse** de qui agit. C'est elle
-- qui répond à « qui a écrit cette note », et elle répond pour tout le monde,
-- fiche ou pas.
--
-- `saisie_par` redevient ce qu'elle est : une commodité — la fiche de qui a
-- saisi, quand il en a une. C'est déjà la forme de `presences.justifiee_par`,
-- posée au chantier 0.03.1 ; deux colonnes qui font le même travail n'ont pas
-- à le faire de deux façons.

ALTER TABLE notes ALTER COLUMN saisie_par DROP NOT NULL;

COMMENT ON COLUMN notes.saisie_par IS
  'La fiche de qui a saisi, quand il en a une. La responsabilité nominative '
  'est dans traces, qui porte l''adresse et vaut pour les comptes sans fiche.';
