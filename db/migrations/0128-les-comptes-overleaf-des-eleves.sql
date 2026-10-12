-- 0128 — Les comptes Overleaf des élèves (chantier 0.07.1, lot 4).
--
-- Overleaf ne crée aucun compte de lui-même (0.15 § 7, seconde barrière) :
-- une tâche de la machine crée d'avance celui de l'élève à qui l'accès est
-- accordé, puis le socle lui écrit. Deux dates : le compte créé, le courrier
-- parti. Nulles : à faire.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE identite.acces_accordes
  ADD COLUMN IF NOT EXISTS compte_cree_le timestamptz,
  ADD COLUMN IF NOT EXISTS avise_le timestamptz;
