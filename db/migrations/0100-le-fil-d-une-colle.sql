-- 0100 — Le fil d'une colle, et le rappel du samedi (chantier 0.22.2, lot 5).
--
-- Sous chaque colle, l'élève écrit à son colleur : demander son rapport,
-- chercher un conseil. Le colleur ne voit pas le même écran ; le fil prend
-- donc le chemin des réclamations (0.23) — un élève, un fil par colle —,
-- adressé au colleur et non à la scolarité. Nature nouvelle : la séance de
-- colle. La contrainte s'élargit, rien de ce qu'elle admettait ne sort.
--
-- Et la marque du rappel du samedi : une par colleur et par semaine.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE fils DROP CONSTRAINT IF EXISTS fils_nature_check;
ALTER TABLE fils ADD CONSTRAINT fils_nature_check
  CHECK (nature IN ('publication', 'absence', 'note', 'colle', 'seance_de_colle'));

CREATE TABLE IF NOT EXISTS colles_rapports_rappels (
  personne_id text NOT NULL,
  semaine date NOT NULL,
  envoye_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (personne_id, semaine)
);
