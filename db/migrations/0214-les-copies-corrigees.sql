-- 0214 — Les copies corrigées (chantier 0.99, lot 4).
--
-- Une ligne par copie d'un devoir que Claude a corrigée : le PDF corrigé
-- (dans les Files du correcteur), les points proposés question par
-- question, la note que le correcteur valide, et le moment où il la livre
-- — la note s'écrit alors dans `notes`, à son nom. L'élève lit la copie
-- avec le rendu du DS.
--
-- L'écran *Corrections* : le correcteur (enseignant) y valide et livre les
-- siennes ; la direction et l'administration les consultent toutes.
--
-- **Additive** : une table neuve, vide, et les droits d'un écran neuf. La
-- migration passe avant la bascule qui s'en sert.

CREATE TABLE IF NOT EXISTS copies_corrigees (
  id text PRIMARY KEY,
  devoir_id text NOT NULL REFERENCES devoirs(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),
  correcteur_id text NOT NULL REFERENCES personnes(id),
  compte text NOT NULL,
  noeud text NOT NULL,
  scan text NOT NULL,
  points jsonb NOT NULL,
  proposee numeric(6,2) NOT NULL,
  a_verifier jsonb NOT NULL DEFAULT '[]',
  proposee_le timestamptz NOT NULL DEFAULT now(),
  valeur numeric(6,2),
  validee_le timestamptz,
  livree_le timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS copies_corrigees_unique ON copies_corrigees (devoir_id, personne_id);
CREATE INDEX IF NOT EXISTS copies_corrigees_correcteur ON copies_corrigees (correcteur_id);

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor',      'corrections', 'consulter', 'lecture'),
  ('tutor',      'corrections', 'valider',   'ecriture'),
  ('admin',      'corrections', 'consulter', 'lecture'),
  ('superStaff', 'corrections', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
