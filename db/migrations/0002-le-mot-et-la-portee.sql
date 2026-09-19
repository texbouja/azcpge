-- 0002 — Le mot qui manquait, et la portée des champs du métier.
--
-- Deux manques que 0.02 laisse, et qui bloquent l'écran « Enseignants » :
--
-- 1. **Le vocabulaire des statuts n'a pas de mot pour un professeur.** Les 36
--    enseignants du centre sont donc rangés en `candidat`, ce qui les fait
--    tomber dans la grille des inscriptions. Ils portent pourtant les 69
--    lignes d'`affectations` (classe × matière), et aucun élève n'en a une :
--    le métier connaît la distinction, le vocabulaire ne la portait pas.
--
-- 2. **Un champ du métier ne dit pas à qui il s'applique.** Un enseignant a un
--    téléphone, pas une moyenne du bac. La portée devient une propriété du
--    champ — déclarée à côté de son libellé — pour qu'en ajouter un plus tard
--    ne demande pas de toucher au code.
--
-- **Additive, et en deux temps.** L'élargissement du vocabulaire ne rend
-- aucune ligne existante invalide ; la reprise des 36 enseignants se fait par
-- un script séparé, après déploiement du code qui tolère les deux formes
-- (règle AGENTS : jamais une migration de données dans le même passage qu'une
-- bascule).

-- **`enseignant` rejoint le vocabulaire.** Un CHECK ne s'élargit pas, il se
-- remplace : on retire l'ancien et on pose le nouveau dans la même
-- transaction, de sorte qu'aucun instant n'existe sans contrainte.
ALTER TABLE personnes DROP CONSTRAINT IF EXISTS personnes_statut_valide;
ALTER TABLE personnes ADD CONSTRAINT personnes_statut_valide
  CHECK (statut IN ('candidat', 'eleve', 'ancien', 'enseignant'));

-- **La portée d'un champ.** `tous` par défaut : un champ déjà déclaré sans
-- portée s'applique à tout le monde, ce qui est le comportement d'avant cette
-- migration. Aucune ligne existante ne change de sens.
ALTER TABLE attributs_definitions
  ADD COLUMN IF NOT EXISTS portee text NOT NULL DEFAULT 'tous';

ALTER TABLE attributs_definitions DROP CONSTRAINT IF EXISTS attributs_portee_valide;
ALTER TABLE attributs_definitions ADD CONSTRAINT attributs_portee_valide
  CHECK (portee IN ('tous', 'eleve', 'enseignant'));

-- **La portée des trois champs déjà déclarés.** Le téléphone sert à joindre
-- n'importe qui ; l'adresse postale et la moyenne du bac ne concernent que la
-- scolarité d'un élève.
UPDATE attributs_definitions SET portee = 'tous'  WHERE id = 'telephone';
UPDATE attributs_definitions SET portee = 'eleve' WHERE id IN ('adresse', 'moyenne_bac');

-- **Les trois champs qui manquaient.** `date_naissance` use du type `date`,
-- déjà admis par le vocabulaire des types et jamais employé jusqu'ici. La
-- profession des parents fait deux champs et non un : fusionner deux colonnes
-- plus tard est facile, séparer un champ déjà rempli ne l'est pas.
INSERT INTO attributs_definitions (id, nom, libelle, type, portee) VALUES
  ('date_naissance',   'date_naissance',   'Date de naissance',     'date',  'eleve'),
  ('profession_pere',  'profession_pere',  'Profession du père',    'texte', 'eleve'),
  ('profession_mere',  'profession_mere',  'Profession de la mère', 'texte', 'eleve')
ON CONFLICT (id) DO NOTHING;
