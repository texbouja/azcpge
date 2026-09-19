-- 0003 — L'administration entre dans le vocabulaire.
--
-- 0002 avait donné un mot aux enseignants ; il en manquait un pour ceux qui
-- administrent. Trois personnes du centre — celles qui tiennent une fonction
-- enregistrée sans porter d'affectation — restaient rangées en « candidat »,
-- et paraissaient dans la grille des candidats comme si elles attendaient une
-- classe.
--
-- **Additive** : élargir un vocabulaire n'invalide aucune ligne existante. La
-- reprise des trois personnes se fait par script séparé, après déploiement du
-- code qui sait lire le mot (règle AGENTS).

ALTER TABLE personnes DROP CONSTRAINT IF EXISTS personnes_statut_valide;
ALTER TABLE personnes ADD CONSTRAINT personnes_statut_valide
  CHECK (statut IN ('candidat', 'eleve', 'ancien', 'enseignant', 'administration'));

-- La portée d'un champ du métier s'ouvre au même mot : un membre de
-- l'administration a un téléphone, pas une moyenne du bac.
ALTER TABLE attributs_definitions DROP CONSTRAINT IF EXISTS attributs_portee_valide;
ALTER TABLE attributs_definitions ADD CONSTRAINT attributs_portee_valide
  CHECK (portee IN ('tous', 'eleve', 'enseignant', 'administration'));
