-- 0141 — La description d'une échéance (chantier 0.90, Sadik, 24 oct.).
--
-- Une échéance TIPE dit ce que l'élève y fait — les listes du portail
-- SCEI, étape par étape. Le texte est du Markdown, tel que l'auteur l'a
-- écrit ; il se rend partout où l'échéance se montre.
--
-- **Additive**, passée avant la bascule qui l'emploie.

ALTER TABLE periodes ADD COLUMN IF NOT EXISTS description text;
