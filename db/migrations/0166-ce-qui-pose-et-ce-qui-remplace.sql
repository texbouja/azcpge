-- 0166 — Ce qui pose, et ce qui remplace (chantier 0.03.10).
--
-- Sadik, 1er nov. 2026 : « Remplace les cours pose donc des séances. Si le
-- créneau choisi est libre elle se contente de poser, sinon elle remplace.
-- “Remplacer” doit avoir le bouton “Intégrer”. » Les deux comportements
-- descendent par *Intégrer* :
--   `pose`     — ses séances, à côté de ce qui est là ;
--   `remplace` — ses séances, et ce qui croise ses heures s'efface.
-- Les natures d'origine qui remplaçaient sous `pose` — le devoir, l'atelier,
-- le conseil — passent à `remplace` : ce qu'elles font ne change pas.
--
-- **Données**, sans schéma ; passée juste avant la bascule qui l'emploie.

UPDATE natures_du_temps SET comportement = 'remplace' WHERE id IN ('devoir', 'atelier', 'conseil') AND comportement = 'pose';
