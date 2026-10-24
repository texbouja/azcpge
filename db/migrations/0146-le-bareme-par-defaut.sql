-- 0146 — Le barème par défaut d'une filière (chantier 0.04.5).
--
-- Un barème du catalogue peut être celui « par défaut » de sa filière, un au
-- plus : il pondère la moyenne indicative de la carte d'un élève (*Mes
-- classes*) et vient en tête au chargement d'un conseil, qui le recopie et
-- décide (règle 12, 0.04). Sadik, 25 oct. 2026 : CCMP pour la filière MP.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE baremes ADD COLUMN IF NOT EXISTS par_defaut boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS baremes_un_defaut_par_filiere ON baremes (filiere) WHERE par_defaut;
UPDATE baremes SET par_defaut = true
  WHERE filiere = 'MP' AND libelle = 'CCMP'
    AND NOT EXISTS (SELECT 1 FROM baremes b WHERE b.filiere = 'MP' AND b.par_defaut);
