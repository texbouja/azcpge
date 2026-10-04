-- 0112 — Le journal (chantier 0.18, lot 3).
--
-- Ce qui s'est passé dans le centre, lisible par la direction : une personne
-- a rejoint, des invitations sont parties, une publication a paru, une colle
-- a été tenue, des notes ont été saisies, rendues, corrigées, un compte a été
-- ouvert (Sadik, 4 oct.). Le journal est posé dans l'UX et pour durer : il a
-- sa table, distincte de l'audit (`traces`), et des données fixées par sorte,
-- dont la phrase se compose à l'écran.
--
-- **Additive**, passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS evenements (
  id text PRIMARY KEY,
  -- Un instant : c'est l'ordre des faits qui compte.
  quand timestamptz NOT NULL DEFAULT now(),
  sorte text NOT NULL,
  -- L'adresse de qui a fait, ou de qui est arrivé.
  acteur text,
  objet text,
  objet_id text,
  -- Les classes que l'événement touche : le filtre de l'écran.
  classe_ids text[] NOT NULL DEFAULT '{}',
  donnees jsonb NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS evenements_quand ON evenements (quand DESC);
CREATE INDEX IF NOT EXISTS evenements_sorte ON evenements (sorte, quand DESC);
CREATE INDEX IF NOT EXISTS evenements_acteur ON evenements (acteur, quand DESC);

-- La direction et l'administration le lisent (Sadik, 4 oct.).
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'journal', 'consulter', 'lecture'),
  ('superStaff', 'journal', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;

-- Les arrivées déjà constatées : la première façon d'entrer de chaque
-- personne inscrite (hors démonstration), à son instant.
INSERT INTO evenements (id, quand, sorte, acteur, objet, objet_id, classe_ids, donnees)
SELECT gen_random_uuid()::text, a.premier, 'arrivee', p.email, 'personne', p.id,
       COALESCE((SELECT array_agg(DISTINCT i.classe_id) FROM inscriptions i WHERE i.personne_id = p.id AND i.classe_id IS NOT NULL), '{}'),
       '{}'::jsonb
  FROM personnes p
  JOIN (SELECT lower(u.email) AS email, min(ac.created_at) AS premier
          FROM identite."user" u JOIN identite.account ac ON ac.user_id = u.id
         GROUP BY 1) a ON a.email = lower(p.email)
 WHERE NOT p.demonstration
   AND NOT EXISTS (SELECT 1 FROM evenements e WHERE e.sorte = 'arrivee' AND e.objet_id = p.id);
