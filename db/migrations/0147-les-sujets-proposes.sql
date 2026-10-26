-- 0147 — Les sujets proposés (chantier 0.64.1).
--
-- Sadik, 26 oct. 2026 : *Sujets de concours* s'ouvre aux professeurs, la
-- publication reste à l'admin. Une proposition désigne des fichiers des
-- Files de son auteur — le `.md` *Sur site*, des PDF — sans les copier :
-- ils restent chez lui jusqu'à la décision. Publiée, elle est posée sous la
-- racine des sujets par qui la valide.
--
-- Les droits vont sur l'écran `lms` : les professeurs proposent, sisadmin@
-- valide, et *Mes tâches* lui montre ce qui attend.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS lms_sujets_proposes (
  id text PRIMARY KEY,
  auteur text NOT NULL,
  -- Le dossier de la matière sous la racine : `Mathématiques`.
  matiere text NOT NULL,
  concours text NOT NULL,
  filiere text,
  session integer NOT NULL,
  epreuve text NOT NULL,
  titre text,
  resume text NOT NULL,
  chapitres jsonb NOT NULL DEFAULT '[]',
  -- Le FileNode du `.md`, dans les Files de l'auteur ; nul : des PDF seuls.
  document text,
  -- Les PDF : [{ "noeud": …, "nom": … }], dans les Files de l'auteur.
  pdfs jsonb NOT NULL DEFAULT '[]',
  etat text NOT NULL DEFAULT 'en_attente'
    CHECK (etat IN ('en_attente', 'publiee', 'renvoyee', 'retiree')),
  motif text,
  propose_le timestamptz NOT NULL DEFAULT now(),
  decide_le timestamptz,
  decide_par text,
  CHECK (document IS NOT NULL OR pdfs <> '[]'::jsonb)
);

CREATE INDEX IF NOT EXISTS lms_sujets_proposes_etat ON lms_sujets_proposes (etat, propose_le);
CREATE INDEX IF NOT EXISTS lms_sujets_proposes_auteur ON lms_sujets_proposes (auteur, propose_le);

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'lms',    'proposer_un_sujet',  'ecriture'),
  ('admin', 'lms',    'valider_les_sujets', 'ecriture'),
  ('admin', 'taches', 'consulter',          'lecture')
ON CONFLICT DO NOTHING;
