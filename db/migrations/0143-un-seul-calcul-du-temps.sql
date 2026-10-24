-- 0143 — L'emploi du temps d'un seul calcul (chantier 0.03.2, lot 1).
--
-- **Une règle ne pose rien pendant les périodes spéciales** de sa classe —
-- vacances, concentrations, concours blancs —, sauf celle qui les accepte.
--
-- **Une période qui descend en séances remplace** celles qu'elle chevauche,
-- sauf celle qu'on a dite « Ne pas remplacer ». Les périodes déjà intégrées
-- ne remplacent rien : leur remplacement changerait l'emploi du temps sans
-- geste de personne.
--
-- **Additive**, passée avant la bascule qui l'emploie.

ALTER TABLE regles_seance ADD COLUMN IF NOT EXISTS periodes_speciales boolean NOT NULL DEFAULT false;
ALTER TABLE periodes ADD COLUMN IF NOT EXISTS remplace boolean;
UPDATE periodes SET remplace = (etat <> 'integree') WHERE remplace IS NULL;
ALTER TABLE periodes ALTER COLUMN remplace SET DEFAULT true;
ALTER TABLE periodes ALTER COLUMN remplace SET NOT NULL;
