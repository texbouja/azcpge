-- 0217 — Les copies déposées (chantier 0.99, lot 6 ; Sadik, 23 déc. 2026).
--
-- Toute la gestion d'une correction se tient dans la publication du devoir,
-- en Espaces communs : les correcteurs y importent leurs scans, rangés dans
-- un dossier `Copies` de la publication, commun à tous — il hérite du
-- partage de l'espace. Chaque scan est allégé avant d'être rangé.
--
-- Une ligne par scan déposé : qui l'a déposé (il en est le correcteur), où
-- il vit, et son poids, reçu puis rangé. La tâche de correction les lit ici.
--
-- **Additive** : une table neuve. Elle passe avant la bascule qui s'en sert.

CREATE TABLE IF NOT EXISTS copies_deposees (
  id text PRIMARY KEY,
  publication_id text NOT NULL REFERENCES lms_publications(id) ON DELETE CASCADE,
  correcteur_id text NOT NULL REFERENCES personnes(id),
  compte text NOT NULL,
  noeud text NOT NULL,
  nom text NOT NULL,
  octets_recus integer NOT NULL,
  octets integer NOT NULL,
  deposee_le timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS copies_deposees_nom ON copies_deposees (publication_id, nom);
CREATE INDEX IF NOT EXISTS copies_deposees_correcteur ON copies_deposees (correcteur_id);
