-- 0114 — Le dépôt de la séance (chantier 0.22.9).
--
-- Les fichiers d'une colle ne sont plus le contenu d'une planche : ils vont
-- au dépôt de la séance (créneau et semaine), commun à ses planches, et une
-- planche les inclut par `![[nom]]`, Texte ou Markdown. Le mode *Fichier*
-- disparaît : une planche est Texte (`riche`) ou Markdown.
--
-- **Additive**, passée avant la bascule qui l'emploie. Les colonnes devenues
-- muettes (`fichier`, `fichier_nom`, et `riche`, `markdown` de 0113) se
-- retireront dans une migration à elles.

CREATE TABLE IF NOT EXISTS colles_depots (
  id text PRIMARY KEY,
  creneau_id text NOT NULL,
  semaine date NOT NULL,
  -- Le nom qu'une planche écrit dans `![[nom]]` : unique dans la séance, jamais renommé.
  nom text NOT NULL,
  -- Le nœud du fichier, dans le Drive du colleur (compte `lms`).
  noeud text NOT NULL,
  type text NOT NULL,
  taille bigint,
  auteur text NOT NULL,
  depose_le timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT colles_depots_unique UNIQUE (creneau_id, semaine, nom)
);

-- Une planche *Fichier* avec son fichier : le fichier entre au dépôt de sa
-- séance, la planche devient Markdown et l'inclut — le même énoncé.
WITH reprises AS (
  SELECT id AS planche_id, creneau_id, semaine, fichier, auteur, coalesce(modifie_le, cree_le) AS le,
         trim(regexp_replace(coalesce(nullif(fichier_nom, ''), 'fichier'), '[][#|\n\r]', '-', 'g')) AS nom
    FROM colles_planches
   WHERE mode = 'fichier' AND fichier IS NOT NULL
), poses AS (
  INSERT INTO colles_depots (id, creneau_id, semaine, nom, noeud, type, auteur, depose_le)
  SELECT gen_random_uuid()::text, creneau_id, semaine, nom, fichier,
         CASE lower(substring(nom FROM '\.([A-Za-z0-9]+)$'))
           WHEN 'pdf' THEN 'application/pdf' WHEN 'png' THEN 'image/png' WHEN 'jpg' THEN 'image/jpeg'
           WHEN 'jpeg' THEN 'image/jpeg' WHEN 'webp' THEN 'image/webp' WHEN 'gif' THEN 'image/gif'
           ELSE 'application/octet-stream' END,
         auteur, le
    FROM reprises
  ON CONFLICT (creneau_id, semaine, nom) DO NOTHING
  RETURNING nom, creneau_id, semaine
)
UPDATE colles_planches p SET mode = 'markdown', source = '![[' || r.nom || ']]', modifie_le = now()
  FROM reprises r
 WHERE p.id = r.planche_id;

-- Une planche *Fichier* sans fichier : une planche Markdown vide.
UPDATE colles_planches SET mode = 'markdown', source = NULL WHERE mode = 'fichier';
