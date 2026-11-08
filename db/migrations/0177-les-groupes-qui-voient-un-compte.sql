-- 0177 — Les groupes qui voient un compte (chantier 0.42, lot 10.2).
--
-- Stalwart v0.16.24 ne fait entrer un compte dans la session des membres
-- d'un groupe qu'au changement de leur appartenance (mesures du lot 7). Au
-- premier partage d'un compte vers un groupe, le socle retire puis remet
-- l'appartenance des membres (Sadik, 8 nov.) ; chaque couple fait l'est une
-- fois, et retenu ici.
--
-- **Additive**, passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS lms_groupes_vus (
  compte text NOT NULL,
  groupe text NOT NULL,
  vu_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (compte, groupe)
);
