-- 0105 — Le plafond propre à une personne (chantier 0.10.4, lot 5).
--
-- Le professeur dont le besoin est légitime : un quota du socle, un plafond
-- de Stalwart, ou les deux, qui l'emportent sur ceux de son statut — à
-- l'inscription, au rattrapage de la nuit, à chaque dépôt. Vide : la règle
-- du statut. Posé par l'administrateur applicatif seul (module des plafonds).
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS quotas_personnels (
  adresse text PRIMARY KEY,
  quota bigint CHECK (quota > 0),
  plafond bigint CHECK (plafond > 0),
  pose_par text NOT NULL,
  pose_le timestamptz NOT NULL DEFAULT now(),
  CHECK (quota IS NOT NULL OR plafond IS NOT NULL)
);
