-- 0082 — Les fils (chantier 0.23, lot 1).
--
-- Un fil est attaché à un objet du centre — une publication, une absence,
-- une note, une évaluation de colle — et porte des messages. Deux formes :
-- la **discussion** (qui lit l'objet lit le fil) et la **réclamation** (un
-- élève, la scolarité, un état). Pas de clé étrangère vers l'objet : les
-- objets vivent dans plusieurs tables, et la lecture le retrouve par sa
-- nature (plan § 7). Rien n'y est recopié de l'objet.
--
-- **Additive**, passée avant la bascule.

CREATE TABLE IF NOT EXISTS fils (
  id text PRIMARY KEY,
  nature text NOT NULL CHECK (nature IN ('publication', 'absence', 'note', 'colle')),
  objet_id text NOT NULL,
  forme text NOT NULL CHECK (forme IN ('discussion', 'reclamation')),
  eleve_id text REFERENCES personnes(id),
  etat text CHECK (etat IN ('ouverte', 'close')),
  cree_le timestamptz NOT NULL DEFAULT now(),
  close_le timestamptz,
  close_par text,
  -- Une réclamation a un élève et un état ; une discussion n'a ni l'un ni l'autre.
  CHECK ((forme = 'reclamation') = (eleve_id IS NOT NULL AND etat IS NOT NULL))
);
-- Une discussion par objet ; une réclamation ouverte par objet et par élève.
CREATE UNIQUE INDEX IF NOT EXISTS fils_discussion ON fils (nature, objet_id) WHERE forme = 'discussion';
CREATE UNIQUE INDEX IF NOT EXISTS fils_reclamation_ouverte ON fils (nature, objet_id, eleve_id) WHERE forme = 'reclamation' AND etat = 'ouverte';
CREATE INDEX IF NOT EXISTS fils_etat ON fils (forme, etat);

CREATE TABLE IF NOT EXISTS fils_messages (
  id text PRIMARY KEY,
  fil_id text NOT NULL REFERENCES fils(id) ON DELETE CASCADE,
  auteur text NOT NULL,
  texte text NOT NULL,
  ecrit_le timestamptz NOT NULL DEFAULT now(),
  corrige_le timestamptz,
  masque_le timestamptz,
  masque_par text
);
CREATE INDEX IF NOT EXISTS fils_messages_fil ON fils_messages (fil_id, ecrit_le);

-- Le dernier avis envoyé, par fil et destinataire : un par heure au plus.
CREATE TABLE IF NOT EXISTS fils_avis (
  fil_id text NOT NULL REFERENCES fils(id) ON DELETE CASCADE,
  destinataire text NOT NULL,
  envoye_le timestamptz NOT NULL,
  PRIMARY KEY (fil_id, destinataire)
);
