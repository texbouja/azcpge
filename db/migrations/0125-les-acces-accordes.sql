-- 0125 — Les accès accordés (chantier 0.07.1, lot 1).
--
-- Overleaf, client OIDC du socle, est réservé au rôle `tutor` (0.15, § 7).
-- Un élève qui en fait la demande y entre aussi, sur l'accord de sisadmin@
-- (Sadik, 11 oct.) : un accès accordé, par client et par adresse, que le
-- socle lit à l'autorisation, à côté du rôle.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS identite.acces_accordes (
  client_id  text NOT NULL,
  adresse    text NOT NULL,
  accorde_par text NOT NULL,
  accorde_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (client_id, adresse)
);
