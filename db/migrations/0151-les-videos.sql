-- 0151 — Les vidéos (Sadik, 28 oct. 2026).
--
-- Le titre et la vignette d'une vidéo YouTube, demandés une fois par le
-- serveur et servis par le socle : le navigateur du lecteur ne parle à
-- YouTube qu'au clic sur le cadre.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS medias_videos (
  id text PRIMARY KEY,
  titre text,
  vignette bytea,
  vignette_type text,
  integrable boolean NOT NULL DEFAULT true,
  lue_le timestamptz NOT NULL DEFAULT now()
);
