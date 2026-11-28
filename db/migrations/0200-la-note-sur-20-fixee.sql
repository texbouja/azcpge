-- **La note sur 20 fixée à la main** (0.13.7 ; Sadik, 28 nov. 2026 : « fixer
-- des notes harmonisées pour ces exceptions, la formule d'harmonisation ne
-- s'appliquant ensuite qu'aux notes qui n'en font pas partie »).
--
-- Vide : la note sur 20 se calcule (harmonisation, ou barème). Posée : elle
-- vaut telle quelle, et la copie sort du calcul de l'échelle des autres.
-- Additive : vide pour toutes.
ALTER TABLE notes ADD COLUMN IF NOT EXISTS sur20_fixee numeric(5, 2);
