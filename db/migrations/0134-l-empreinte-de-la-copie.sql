-- 0134 — L'empreinte de la copie (chantier 0.61, lot 1).
--
-- Les programmes et les témoignages que le socle recopie dans Files peuvent
-- y être corrigés (sisadmin@) : la copie devient la source. Chaque fichier
-- posé garde l'empreinte du texte du dépôt qui l'a posé ; la tâche de la
-- nuit ne remplace plus que ce que personne n'a touché.
--
-- **Additive**, passée **avant** la bascule : l'ancien code ignore la
-- colonne. Nulle pour un dossier, et pour un fichier posé avant ce chantier.

ALTER TABLE lms_dossiers ADD COLUMN empreinte text;
