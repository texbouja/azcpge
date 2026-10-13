-- 0132 — Les marque-pages de la liseuse PDF (chantier 0.37, lot 1).
--
-- Ceux du lecteur : une adresse, la clé d'un document (`piece:<id>`), une
-- page. Chacun ne lit et n'écrit que les siens ; la section se lit dans le
-- sommaire du PDF à l'affichage, elle ne se recopie pas ici.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS lms_marque_pages (
  adresse  text NOT NULL,
  document text NOT NULL,
  page     integer NOT NULL CHECK (page >= 1),
  pose_le  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (adresse, document, page)
);
