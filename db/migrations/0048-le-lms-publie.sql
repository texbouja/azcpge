-- 0048 — Le LMS publie (chantier 0.20, lots 5 à 9).
--
-- **Les dossiers racines se retiennent.** Le dossier d'un professeur et celui
-- d'un espace commun vivent dans le compte `lms`, posés par l'exploitation ou
-- par l'administration (plan 0.20, § 8). Un professeur ne voit pas leur
-- parent : il ne saurait pas les retrouver par leur chemin. Leur identifiant
-- s'écrit donc ici, une fois.
--
-- **La clé déléguée se garde chiffrée** (plan 0.20, § 9) : l'auteur la crée
-- en programmant, le minuteur du socle s'en sert à l'heure dite, puis elle
-- se détruit ou expire chez Stalwart. La base n'en garde que la forme chiffrée par le
-- secret de session du socle — jamais en clair.

CREATE TABLE lms_dossiers (
  -- `professeur:<adresse>` ou `espace:<groupe>`.
  cle text PRIMARY KEY,
  noeud text NOT NULL,
  pose_le timestamptz NOT NULL DEFAULT now()
);

-- **Une clé par auteur, pas par publication.** Stalwart borne à cinq les
-- mots de passe d'application d'un compte (mesuré le 24 sept., `overQuota`) :
-- une clé par publication programmée en épuiserait le quota à la sixième.
-- L'auteur n'en a donc qu'une, qui dure jusqu'à sa dernière échéance ; elle
-- se remplace quand une échéance plus lointaine arrive, et se détruit
-- elle-même quand plus rien n'attend.
CREATE TABLE lms_cles (
  auteur text PRIMARY KEY,
  -- L'identifiant de l'AppPassword chez Stalwart, pour le détruire.
  cle_id text NOT NULL,
  chiffre text NOT NULL,
  expire_le timestamptz NOT NULL
);

-- Ce qui a empêché le minuteur, s'il a échoué : l'auteur le lit.
ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS echec text;

-- **Prévenir** : un courrier part aux élèves visés quand la publication
-- devient visible.
ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS prevenir boolean NOT NULL DEFAULT false;
