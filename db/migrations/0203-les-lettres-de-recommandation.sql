-- 0203 — Les lettres de recommandation (chantier 0.97, lot 2).
--
-- Les organismes à qui l'on écrit, et les modèles que la direction dépose
-- (leur fichier vit dans le Drive du centre). L'écran *Recommandations* :
-- la direction et l'administration l'écrivent ; la scolarité le consulte.
-- Les enseignants et les élèves y entreront avec leurs lettres (lots 3 à
-- 5) : sans elles, l'écran ne leur montrerait rien.
--
-- **Additive** : deux tables neuves, vides, et des droits d'un écran neuf.

CREATE TABLE IF NOT EXISTS reco_organismes (
  id text PRIMARY KEY,
  nom text NOT NULL,
  cree_par text NOT NULL,
  cree_le timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS reco_organismes_nom ON reco_organismes (lower(nom));

CREATE TABLE IF NOT EXISTS reco_modeles (
  id text PRIMARY KEY,
  nom text NOT NULL,
  organisme_id text REFERENCES reco_organismes(id),
  enseignant_id text REFERENCES personnes(id),
  noeud text NOT NULL,
  nom_du_fichier text NOT NULL,
  depose_par text NOT NULL,
  depose_le timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS reco_modeles_vise ON reco_modeles (enseignant_id, organisme_id);

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('admin',      'recommandations', 'consulter', 'lecture'),
  ('admin',      'recommandations', 'ecrire',    'ecriture'),
  ('superStaff', 'recommandations', 'consulter', 'lecture'),
  ('superStaff', 'recommandations', 'ecrire',    'ecriture'),
  ('staff',      'recommandations', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
