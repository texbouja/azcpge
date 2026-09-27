-- 0069 — Une publication s'adresse à des cohortes (chantier 0.20.1, lot 3).
--
-- À côté des classes, les cohortes visées d'une publication. Une cohorte
-- visée ne se retire pas (`RESTRICT`) : ses élèves perdraient en base ce que
-- Stalwart leur laisserait lire.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS lms_publications_cohortes (
  publication_id text NOT NULL REFERENCES lms_publications(id) ON DELETE CASCADE,
  cohorte_id text NOT NULL REFERENCES cohortes(id) ON DELETE RESTRICT,
  PRIMARY KEY (publication_id, cohorte_id)
);

CREATE INDEX IF NOT EXISTS lms_publications_cohortes_cohorte ON lms_publications_cohortes (cohorte_id);
