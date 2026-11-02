-- 0168 — Les objectifs d'une activité (chantier 0.20.6).
--
-- Sadik, 2 nov. 2026 : la modale d'une activité porte ses objectifs, en
-- Markdown ; la carte les rend. Le texte tel que l'auteur l'a écrit.
--
-- **Additive**, passée avant la bascule qui la lit : le code lit toutes les
-- colonnes de la cohorte.

ALTER TABLE cohortes ADD COLUMN IF NOT EXISTS objectifs text NOT NULL DEFAULT '';
