-- 0027 — La matière quitte le devoir (chantier 0.04).
--
-- **Seconde des deux passes.** La colonne est née sur `periodes` en 0026 et
-- s'est remplie ; le code déployé depuis lit la matière sur l'événement et
-- n'écrit plus celle-ci. Elle peut donc partir.
--
-- **Une seule source.** La matière d'un devoir *est* celle de son événement :
-- la tenir aux deux endroits, c'était accepter qu'un jour l'un des deux range
-- des notes dans la mauvaise colonne de bulletin.

ALTER TABLE devoirs DROP COLUMN matiere_id;
