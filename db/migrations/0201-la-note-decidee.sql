-- **La note décidée** (0.13.8 ; Sadik, 29 nov. 2026 : « Les absents, eux,
-- auront une note décidée par la direction ou le conseil » ; un dispensé
-- « recevra ses notes d'anglais en CAT »).
--
-- Une copie sans note brute ni absence — celle d'un dispensé — tient
-- désormais par sa note sur 20 décidée. Rien d'autre ne change : une ligne
-- qui ne dirait rien reste refusée (règle 9), et un absent garde son
-- absence sous la note qu'on lui décide. Toutes les lignes en base
-- satisfont déjà la nouvelle forme, plus large.
ALTER TABLE notes DROP CONSTRAINT IF EXISTS notes_absent_ou_notee;
ALTER TABLE notes ADD CONSTRAINT notes_absent_ou_notee
  CHECK ((absent AND valeur IS NULL) OR (NOT absent AND (valeur IS NOT NULL OR sur20_fixee IS NOT NULL)));
