-- 0044 — Le statut remplace le cursus, et il se remplit (chantier 0.12).
--
-- **`statut_cursus` devient `statut`**, et cesse d'être un champ de deuxième
-- année : `1/2` s'y écrit désormais comme les autres. Sadik, le 23 sept.
-- 2026 : « c'est un champ éditable, donc le staff peut corriger, et il peut
-- être renseigné à vide lors d'une inscription en cours de parcours.
-- L'arbitrage n'avait tout simplement pas reçu la réponse la plus logique. »
--
-- **Ce que cela renverse.** Le 19 sept., la déduction avait été écartée :
-- « un élève peut intégrer le centre directement en 3/2, 5/2 ou 7/2 ;
-- afficher une présomption comme un fait la rend indiscernable d'une
-- saisie » (`lib/sis/cursus.ts`). Le renversement est assumé et daté : la
-- valeur n'est plus une déduction affichée, c'est une **valeur par défaut
-- éditable**, que la scolarité corrige là où elle se saisit.
--
-- **Expansion d'abord, contraction ensuite.** La colonne s'ajoute à côté de
-- l'ancienne plutôt que de la renommer : le code en ligne lit encore
-- `statut_cursus`, et une migration destructive ne se fait jamais dans le
-- même passage qu'un déploiement (AGENTS.md). `statut_cursus` se retire dans
-- une migration suivante, une fois le socle basculé.

ALTER TABLE inscriptions ADD COLUMN IF NOT EXISTS statut text;

-- Ce qui était déjà saisi passe tel quel.
UPDATE inscriptions SET statut = statut_cursus WHERE statut_cursus IS NOT NULL;

-- **La première année n'a qu'un statut possible** : on ne double pas la
-- première année en CPGE, on passe ou l'on s'en va. Aucune présomption ici.
UPDATE inscriptions SET statut = '1/2' WHERE annee_de_cycle = 1 AND statut IS NULL;

-- **La deuxième année prend `3/2` par défaut** — le cas le plus fréquent,
-- et le staff corrige les `5/2` et `7/2` depuis la fiche de l'inscrit.
UPDATE inscriptions SET statut = '3/2' WHERE annee_de_cycle = 2 AND statut IS NULL;

ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_statut_valide;
ALTER TABLE inscriptions ADD CONSTRAINT inscriptions_statut_valide
  CHECK (statut IS NULL OR statut IN ('1/2', '3/2', '5/2', '7/2'));

COMMENT ON COLUMN inscriptions.statut IS
  'Le statut de l''élève dans sa prépa : 1/2 en première année, puis 3/2, '
  '5/2, 7/2. Éditable, et vide tant qu''une inscription en cours de parcours '
  'n''a pas été renseignée.';
