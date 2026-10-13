-- 0131 — Le blog (chantier 0.36, lot 1).
--
-- Un article : un titre, un résumé, un texte (Markdown, en-tête YAML
-- compris), tels que l'auteur les écrit. `publie_le` nul : un brouillon,
-- que son auteur seul lit. Le blog traverse les années : pas de colonne
-- d'année.
--
-- **Les étiquettes** sont un index, tiré du texte à chaque enregistrement
-- (l'en-tête `tags`, les `#étiquettes`) : `cle` sans casse ni accents, pour
-- comparer ; `libelle` tel que la première occurrence l'écrit.
--
-- Le fil d'un article (nature `article`), et le droit `bloguer` : les
-- professeurs et le superStaff.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS lms_articles (
  id           text PRIMARY KEY,
  auteur       text NOT NULL,
  titre        text NOT NULL,
  resume       text NOT NULL,
  texte        text NOT NULL,
  cree_le      timestamptz NOT NULL DEFAULT now(),
  publie_le    timestamptz,
  modifie_le   timestamptz,
  epingle_le   timestamptz,
  epingle_par  text,
  retire_le    timestamptz,
  CONSTRAINT lms_articles_resume CHECK (length(resume) <= 300)
);
CREATE INDEX IF NOT EXISTS lms_articles_publie ON lms_articles (publie_le DESC) WHERE retire_le IS NULL;
CREATE INDEX IF NOT EXISTS lms_articles_auteur ON lms_articles (auteur);

CREATE TABLE IF NOT EXISTS lms_articles_etiquettes (
  article_id text NOT NULL REFERENCES lms_articles(id) ON DELETE CASCADE,
  cle        text NOT NULL,
  libelle    text NOT NULL,
  PRIMARY KEY (article_id, cle)
);
CREATE INDEX IF NOT EXISTS lms_articles_etiquettes_cle ON lms_articles_etiquettes (cle);

ALTER TABLE fils DROP CONSTRAINT IF EXISTS fils_nature_check;
ALTER TABLE fils ADD CONSTRAINT fils_nature_check
  CHECK (nature IN ('publication', 'absence', 'note', 'colle', 'seance_de_colle', 'annonce', 'article'));

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor',      'lms', 'bloguer', 'ecriture'),
  ('superStaff', 'lms', 'bloguer', 'ecriture')
ON CONFLICT DO NOTHING;
