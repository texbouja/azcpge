-- 0006 — Les matières deviennent une liste du centre.
--
-- `affectations.matiere` était du **texte libre**. Sans conséquence tant que
-- personne ne le saisissait — la reprise l'avait rempli d'un coup, à partir de
-- l'ancien outil. À partir du moment où un écran le propose, « Maths » et
-- « Mathématiques » deviennent deux matières, et l'emploi du temps les
-- traitera comme deux.
--
-- Toutes les autres listes de cette base sont fermées et vérifiées une à une
-- par l'épreuve de structure. La matière était la dernière exception, et la
-- plus exposée.
--
-- **Additive.** La colonne de texte reste en place : elle se retirera dans un
-- passage à elle, une suppression étant destructrice (règle AGENTS). Le code
-- déployé tolère les deux formes avant que la reprise n'ait lieu.

CREATE TABLE IF NOT EXISTS matieres (
  id       text PRIMARY KEY,
  nom      text NOT NULL,
  cree_le  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS matieres_nom ON matieres (nom);

-- **Les matières viennent de ce qui s'enseigne**, pas d'une liste écrite à la
-- main : le centre en a dix cette année, et ce sont elles qui font foi.
-- L'identifiant se dérive du nom — minuscules, sans accent ni ponctuation —
-- pour qu'il se lise dans une URL et ne dépende pas d'un ordre d'insertion.
INSERT INTO matieres (id, nom)
SELECT
  regexp_replace(
    lower(translate(matiere, 'àâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ''’-', 'aaaeeeeiioouuucAAAEEEEIIOOUUUC   ')),
    '[^a-z0-9]+', '_', 'g'
  ),
  matiere
FROM (SELECT DISTINCT matiere FROM affectations WHERE matiere IS NOT NULL) AS d
ON CONFLICT (nom) DO NOTHING;

-- Le rattachement. `NOT NULL` viendra quand la colonne de texte s'en ira :
-- d'ici là, les deux formes coexistent, ce qui est exactement ce que la règle
-- des bascules demande.
ALTER TABLE affectations ADD COLUMN IF NOT EXISTS matiere_id text REFERENCES matieres (id);

UPDATE affectations a
SET matiere_id = m.id
FROM matieres m
WHERE a.matiere = m.nom AND a.matiere_id IS NULL;

CREATE INDEX IF NOT EXISTS affectations_matiere ON affectations (matiere_id, annee);
