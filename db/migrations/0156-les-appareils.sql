-- 0156 — Les appareils qui reçoivent les notifications (chantier 0.04.7, lot 2).
--
-- Un navigateur n'a qu'un abonnement Web Push par profil : il s'enregistre
-- une fois, par son adresse au service de push et ses deux clés. Chaque
-- compte qui y active les notifications s'y rattache ; changer de compte
-- n'en détache aucun (Sadik change de compte dans le même Chrome). Pas
-- d'échéance : seul le navigateur remplace un abonnement, et le service de
-- push le dit (404, 410) — l'appareil s'efface alors.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS notifications_appareils (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  endpoint    text NOT NULL UNIQUE,
  p256dh      text NOT NULL,
  auth        text NOT NULL,
  cree_le     timestamptz NOT NULL DEFAULT now(),
  vu_le       timestamptz NOT NULL DEFAULT now(),
  envoye_le   timestamptz
);

CREATE TABLE IF NOT EXISTS notifications_rattachements (
  appareil    bigint NOT NULL REFERENCES notifications_appareils (id) ON DELETE CASCADE,
  adresse     text NOT NULL,
  rattache_le timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (appareil, adresse)
);

CREATE INDEX IF NOT EXISTS notifications_rattachements_adresse ON notifications_rattachements (adresse);
