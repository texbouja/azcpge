-- 0007 — Le nom court d'une matière, et l'ordre d'affichage.
--
-- « Culture arabe et traduction » ne loge pas dans une case d'emploi du temps.
-- L'ancien projet en tenait un nom court pour chacune, et celui de /opt/mpstar
-- porte la même chose (`subject.short_name`, `subject.position`) : la reprise
-- des séances le voudra, et le poser maintenant évite de le rétro-ajouter sur
-- des données déjà en service.
--
-- **Deux noms courts sont attestés**, et repris tels quels : `HGG` et `SI`
-- apparaissent dans l'ancien dépôt (migration `0006-matieres-du-centre.sql`,
-- où « HGG » et « Sciences industrielles » étaient les écritures du centre).
-- **Les huit autres sont proposés par l'agent** et attendent la relecture de
-- Sadik — ils se corrigent par un `UPDATE`, sans migration.
--
-- Le rang ordonne l'affichage : sans lui, une liste se range par ordre
-- alphabétique, qui n'est l'ordre de personne.

ALTER TABLE matieres ADD COLUMN IF NOT EXISTS nom_court text;
ALTER TABLE matieres ADD COLUMN IF NOT EXISTS rang integer NOT NULL DEFAULT 0;

UPDATE matieres SET nom_court = v.court, rang = v.rang
FROM (VALUES
  ('mathematiques',                        'Maths',     10),
  ('physique',                             'Physique',  20),
  ('chimie',                               'Chimie',    30),
  ('sciences_de_l_ingenieur',              'SI',        40),
  ('informatique',                         'Info',      50),
  ('francais',                             'Français',  60),
  ('anglais',                              'Anglais',   70),
  ('culture_arabe_et_traduction',          'Arabe',     80),
  ('histoire_geographie_et_geopolitique',  'HGG',       90),
  ('economie_et_droit',                    'Éco-Droit', 100)
) AS v(id, court, rang)
WHERE matieres.id = v.id AND matieres.nom_court IS NULL;

-- Une matière ouverte plus tard sans nom court se rabat sur son nom entier :
-- un libellé long vaut mieux qu'un libellé vide.
UPDATE matieres SET nom_court = nom WHERE nom_court IS NULL;

ALTER TABLE matieres ALTER COLUMN nom_court SET NOT NULL;
