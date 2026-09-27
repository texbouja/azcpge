-- 0061 — Ce qu'une cohorte ouvre (chantier 0.14, lot 3).
--
-- **Le jumeau de `rbac_liens`, pour la cohorte.** `rbac_liens` dit ce qu'un
-- lien à une **classe** ouvre ; `rbac_cohortes` dit ce qu'une place dans une
-- **cohorte** ouvre — à ses animateurs ou à ses membres, selon sa nature.
-- L'étendue `cohorte` : les élèves de la cohorte, et eux seuls.
--
-- C'est le lien « interroge » du plan 0.22 (lot 5, absorbé ici) : un
-- colleur, même extérieur et sans classe, ouvre la fiche des élèves de ses
-- cohortes *Colle*, et tient la feuille d'appel de ses colles.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS rbac_cohortes (
  nature  text NOT NULL REFERENCES cohortes_natures(id),
  qualite text NOT NULL CHECK (qualite IN ('animateur', 'membre')),
  ecran   text NOT NULL,
  action  text NOT NULL,
  etendue text NOT NULL CHECK (etendue IN ('cohorte', 'soi')),
  PRIMARY KEY (nature, qualite, ecran, action)
);

INSERT INTO rbac_cohortes (nature, qualite, ecran, action, etendue) VALUES
  ('colle',      'animateur', 'classes',  'consulter', 'cohorte'),
  ('colle',      'animateur', 'absences', 'consulter', 'cohorte'),
  ('colle',      'animateur', 'absences', 'appeler',   'cohorte'),
  ('simulation', 'animateur', 'classes',  'consulter', 'cohorte'),
  ('simulation', 'animateur', 'absences', 'consulter', 'cohorte'),
  ('simulation', 'animateur', 'absences', 'appeler',   'cohorte')
ON CONFLICT DO NOTHING;
