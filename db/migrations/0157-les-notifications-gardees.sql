-- 0157 — Les notifications gardées (chantier 0.04.7, lot 3).
--
-- Celles du système disparaissent trop vite (Sadik, 29 oct.) : chaque
-- notification se garde dans le socle, pour son destinataire, lue ou non.
-- Elle se garde même sans appareil inscrit — la cloche du socle la montre.
-- Soixante jours, puis elle s'efface au passage d'une suivante.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS notifications (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  adresse  text NOT NULL,
  titre    text NOT NULL,
  texte    text NOT NULL,
  lien     text,
  sujet    text,
  cree_le  timestamptz NOT NULL DEFAULT now(),
  lue_le   timestamptz
);

CREATE INDEX IF NOT EXISTS notifications_adresse_cree_le ON notifications (adresse, cree_le DESC);
