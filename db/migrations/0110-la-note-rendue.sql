-- 0110 — La note rendue (chantier 0.04.4, lot 1).
--
-- La note d'un DS se lit après un geste, « Rendre », que fait la scolarité
-- sur l'épreuve entière ; une note rendue ne change plus sans un motif écrit
-- pour l'élève (Sadik, 3 et 4 oct. ; relevé 0.40, D3).
--
-- **Additive**, passée avant la bascule qui l'emploie : le code d'avant ne
-- lit aucune de ces colonnes.

-- **Le rendu, un instant** : il se date là où il a eu lieu, et ne se reprend
-- pas (plan § 6, point 4).
ALTER TABLE devoirs ADD COLUMN IF NOT EXISTS rendu_le timestamptz;
ALTER TABLE devoirs ADD COLUMN IF NOT EXISTS rendu_par text REFERENCES personnes(id);

-- **Ce qui a changé après le rendu, et pourquoi.** Une ligne par élève dont
-- la note a bougé ; une ligne sans élève quand c'est l'épreuve (le barème, la
-- fourchette) : chaque élève lit alors le même motif.
--
-- La clé est l'épreuve et l'élève, non la ligne de note : une note se
-- réécrit à chaque saisie et change d'identifiant.
CREATE TABLE IF NOT EXISTS notes_corrections (
  id text PRIMARY KEY,
  devoir_id text NOT NULL REFERENCES devoirs(id) ON DELETE CASCADE,
  personne_id text REFERENCES personnes(id),
  -- L'avant et l'après, bruts : ce que le correcteur a écrit, pas la note
  -- sur 20, qui se calcule. Vides pour une correction de l'épreuve.
  avant_valeur numeric(6, 2),
  avant_absent boolean,
  apres_valeur numeric(6, 2),
  apres_absent boolean,
  -- Ce que lit l'élève. Écrit pour lui, tel quel : ni balisage, ni gabarit.
  motif text NOT NULL CHECK (length(btrim(motif)) > 0),
  par text REFERENCES personnes(id),
  le timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notes_corrections_devoir ON notes_corrections (devoir_id);
CREATE INDEX IF NOT EXISTS notes_corrections_personne ON notes_corrections (personne_id);

-- Les deux épreuves de la démonstration étaient lisibles : elles le restent.
UPDATE devoirs SET rendu_le = now()
 WHERE rendu_le IS NULL
   AND id IN (SELECT DISTINCT devoir_id FROM notes)
   AND periode_id IN (SELECT pc.periode_id FROM periodes_classes pc
                        JOIN classes c ON c.id = pc.classe_id
                       WHERE c.demonstration);

-- Le geste se fait sous `notes › saisir` : qui tient la plume rend (plan
-- § 6, point 2). Aucune action nouvelle.
