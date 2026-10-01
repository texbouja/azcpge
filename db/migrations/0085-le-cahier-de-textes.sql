-- 0085 — Le cahier de textes (chantier 0.25, lot 1).
--
-- Une entrée par séance de cours ou de TP : ce qui a été fait, ce qui est
-- donné, pour quel jour. Écrite par qui tient la séance, visible dès
-- qu'écrite, toujours modifiable (Sadik, 1ᵉʳ oct.). Rien n'est recopié de la
-- séance : la classe, la matière, le jour se lisent par elle.
--
-- `mode` et le texte tels qu'écrits, comme la planche (0.22) : `markdown`,
-- ou `riche` — le JSON de l'éditeur.
--
-- **La séance ne s'efface pas sous son entrée** (`ON DELETE RESTRICT`) : la
-- première entrée détache la séance de sa règle, comme l'appel, et la
-- régénération d'une règle ne la touche plus.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS cahier_entrees (
  seance_id text PRIMARY KEY REFERENCES seances(id) ON DELETE RESTRICT,
  mode text NOT NULL CHECK (mode IN ('markdown', 'riche')),
  contenu text NOT NULL DEFAULT '',
  travail text NOT NULL DEFAULT '',
  -- Le jour où le travail est attendu, mural.
  travail_pour date,
  auteur text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now(),
  modifiee_le timestamptz
);

-- Le rappel du soir : une fois par séance, jamais deux.
CREATE TABLE IF NOT EXISTS cahier_rappels (
  seance_id text PRIMARY KEY REFERENCES seances(id) ON DELETE CASCADE,
  envoye_le timestamptz NOT NULL
);
