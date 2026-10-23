-- 0142 — La démonstration retirée (chantier 0.16.2, lot 4).
--
-- Les données et les comptes de démonstration sont détruits (lots 1 et 2),
-- et le code en ligne ne lit plus ces colonnes (lot 3, basculé avant). Elles
-- partent : une colonne qui ne dit plus rien finit par être relue.
--
-- **Destructive**, donc seule, après la bascule du code qui l'ignore ; la
-- garde vérifie qu'aucune ligne n'est encore marquée.

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'classes' AND column_name = 'demonstration')
     AND EXISTS (SELECT 1 FROM classes WHERE demonstration) THEN
    RAISE EXCEPTION 'une classe de démonstration reste en base';
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'personnes' AND column_name = 'demonstration')
     AND EXISTS (SELECT 1 FROM personnes WHERE demonstration) THEN
    RAISE EXCEPTION 'une personne de démonstration reste en base';
  END IF;
END $$;

ALTER TABLE classes DROP COLUMN IF EXISTS demonstration;
ALTER TABLE personnes DROP COLUMN IF EXISTS demonstration;
