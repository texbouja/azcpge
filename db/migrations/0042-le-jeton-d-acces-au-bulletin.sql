-- 0042 — Le jeton d'accès au bulletin (chantier 0.04, lot 9, §3 du plan).
--
-- « Le document jamais servi depuis une adresse devinable — un jeton à usage
-- unique, qui expire, lié à la session. » Il gate le compte élève **déjà
-- existant** : sans lui, un compte élève n'a aucune route vers un bulletin,
-- quel que soit son rôle — la table dit, en plus, lequel des bulletins d'un
-- conseil il ouvre, une fois, avant expiration.
--
-- **La direction pose le jeton** (`conseils.tenir`, comme le reste de la
-- production des bulletins) ; **l'élève le consomme**, depuis son propre
-- compte : la garde vérifie qu'il est bien celui à qui le jeton a été posé,
-- jamais un identifiant pris sur parole dans l'URL.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('eleve', 'bulletin', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;

CREATE TABLE bulletins_jetons (
  id text PRIMARY KEY,

  -- Le secret qui figure dans l'URL — distinct de `id`, pour ne jamais faire
  -- de la clé primaire une valeur qu'on distribue.
  valeur text NOT NULL,

  conseil_id text NOT NULL REFERENCES conseils(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),

  cree_le timestamptz NOT NULL DEFAULT now(),
  cree_par text REFERENCES personnes(id),

  expire_le timestamptz NOT NULL,
  -- Posé à la première consommation réussie, et à elle seule : c'est ce qui
  -- fait qu'un jeton ne sert qu'une fois.
  consomme_le timestamptz
);

COMMENT ON TABLE bulletins_jetons IS
  'Un accès à usage unique au bulletin d''un élève, posé par la direction, '
  'consommé depuis le compte de l''élève lui-même (§3 du plan).';

CREATE UNIQUE INDEX bulletins_jetons_valeur ON bulletins_jetons (valeur);

-- Ce que la pose vient chercher : le jeton encore valable d'un élève pour ce
-- conseil, pour l'invalider avant d'en poser un neuf.
CREATE INDEX bulletins_jetons_conseil_personne ON bulletins_jetons (conseil_id, personne_id);
