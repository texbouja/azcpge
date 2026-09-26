-- 0052 — Le groupe de colle, champ de l'inscription (chantier 0.22, lot 3).
--
-- **Il se loge à côté du groupe de TP** : le staff forme les groupes de colle
-- d'une classe, et chaque élève en porte le nom (`G1`, `G2`…) sur son
-- inscription de l'année. Le colloscope désigne un groupe par ce nom, dans la
-- classe de sa feuille — un nom n'a de sens que dans sa classe.
--
-- Pas de liste fermée, contrairement au groupe de TP : le nombre de groupes
-- dépend de l'effectif (8 à 12 selon les classes).
--
-- **Additive**, passée avant la bascule : le code en ligne ignore la colonne,
-- le code nouveau la lit (précédent : 0050).

ALTER TABLE inscriptions ADD COLUMN IF NOT EXISTS groupe_colle text;

ALTER TABLE inscriptions DROP CONSTRAINT IF EXISTS inscriptions_groupe_colle;
ALTER TABLE inscriptions ADD CONSTRAINT inscriptions_groupe_colle
  CHECK (groupe_colle IS NULL OR (length(groupe_colle) BETWEEN 1 AND 20 AND groupe_colle = upper(btrim(groupe_colle))));

CREATE INDEX IF NOT EXISTS inscriptions_groupe_colle ON inscriptions (classe_id, annee, groupe_colle)
  WHERE groupe_colle IS NOT NULL;
