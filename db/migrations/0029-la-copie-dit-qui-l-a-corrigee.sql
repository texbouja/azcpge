-- 0029 — La copie dit qui l'a corrigée (chantier 0.04, règle 26).
--
-- **Le correcteur appartient à la copie, pas au devoir.** C'est un fait
-- constaté au moment où la note s'écrit — *celui-ci a corrigé celle-là* —, et
-- non une répartition annoncée d'avance. Un DS commun se corrige d'ordinaire
-- à plusieurs, chacun prenant les copies de sa classe ; mais rien ne garantit
-- que cela se passera ainsi, et une répartition posée à la programmation
-- serait à défaire au premier imprévu.
--
-- **Ce n'est pas `saisie_par`.** Celle-là dit qui a **tapé** la note — la
-- scolarité, qui tient la plume (règle 1). Celle-ci dit qui a **corrigé la
-- copie** — un professeur, qui ne la tape pas. Les confondre rendrait
-- illisible « ce que j'ai corrigé » dès que la saisie est déléguée, c'est-à-
-- dire toujours.
--
-- La liste reste fermée — les professeurs responsables de la matière dans la
-- classe de l'élève — et c'est la route qui la tient : une contrainte ne sait
-- pas joindre quatre tables. La clé étrangère garantit au moins que le
-- correcteur est une personne du centre.

ALTER TABLE notes ADD COLUMN correcteur_id text REFERENCES personnes(id);

COMMENT ON COLUMN notes.correcteur_id IS
  'Qui a corrigé cette copie. Se décide à la saisie, ligne par ligne. '
  'Distinct de saisie_par, qui dit qui a tapé la note.';

CREATE INDEX notes_correcteur ON notes (correcteur_id);
