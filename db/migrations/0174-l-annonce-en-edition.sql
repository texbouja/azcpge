-- 0174 — La version en édition d'une annonce (chantier 0.34.7).
--
-- Ce que l'auteur réécrit d'une annonce parue, enregistré de lui-même, à
-- part de ce que lit son public : `{ titre, texte, classeIds, eleves,
-- matieres, professeurs, enregistreeLe }`. « Publier » la recopie, puis la
-- vide. Nulle : rien en cours.
--
-- **Additive**, passée avant la bascule qui la lit.

ALTER TABLE lms_annonces ADD COLUMN IF NOT EXISTS edition jsonb;
