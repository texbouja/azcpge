-- 0123 — Les natures des activités (chantier 0.20.3, lot 1).
--
-- Une publication d'activité a pour catégorie la nature de l'activité
-- (Sadik, 10 oct.) : à chaque nature de professeur, sa catégorie — nom,
-- abrégé, couleur —, tenue hors des listes de *Mes cours*, dont les
-- catégories restent figées. La nature se règle dans *Paramètres*
-- (superstaff, sisadmin@).
--
-- Les cinq natures par défaut. *Soutien* part après le déploiement (0124).
--
-- **Additive**, passée avant la bascule.

ALTER TABLE lms_categories
  ADD COLUMN IF NOT EXISTS nature text UNIQUE REFERENCES cohortes_natures(id) ON DELETE CASCADE;

INSERT INTO cohortes_natures (id, officielle, evaluee, droit_membres, droit_animateurs) VALUES
  ('renforcement', false, true, 'lire', 'editer'),
  ('atelier',      false, true, 'lire', 'editer'),
  ('synthese',     false, true, 'lire', 'editer'),
  ('ds',           false, true, 'lire', 'editer'),
  ('concours',     false, true, 'lire', 'editer')
ON CONFLICT (id) DO NOTHING;

INSERT INTO lms_categories (id, nom, abrege, couleur, rang, nature) VALUES
  ('nature-renforcement', 'Renforcement',       'Rf', 'indigo', 101, 'renforcement'),
  ('nature-atelier',      'Atelier',            'At', 'amber',  102, 'atelier'),
  ('nature-synthese',     'Sujets de synthèse', 'SS', 'purple', 103, 'synthese'),
  ('nature-ds',           'Devoirs surveillés', 'DS', 'red',    104, 'ds'),
  ('nature-concours',     'Sujets de concours', 'SC', 'teal',   105, 'concours')
ON CONFLICT (id) DO NOTHING;
