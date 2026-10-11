-- 0127 — Les verrous des documents (chantier 0.50, lot 2).
--
-- L'éditeur de documents (OnlyOffice, par WOPI) réserve le document qu'il
-- édite. Un FileNode de Stalwart n'a pas de verrou : le socle les tient,
-- par compte et document. Un verrou dure trente minutes (`expire_le`) ; un
-- verrou expiré vaut un document libre. `verrou` nul : libre.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS wopi_verrous (
  compte    text NOT NULL,
  fichier   text NOT NULL,
  verrou    text,
  expire_le timestamptz,
  PRIMARY KEY (compte, fichier),
  CONSTRAINT wopi_verrous_longueur CHECK (verrou IS NULL OR length(verrou) <= 1024)
);
