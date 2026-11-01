-- 0164 — Les types et les natures du temps (chantier 0.03.10, lot 1).
--
-- Sadik, 1er nov. 2026 : la direction règle les *Types* de l'emploi du temps
-- et les *Natures* de l'Agenda ; les noms ne sont plus écrits dans le
-- schéma. Les trois `CHECK` qui les listaient deviennent des clés étrangères
-- vers `natures_du_temps`. Les clés existantes restent des identifiants ;
-- une nature neuve en reçoit une sans nom.
--
-- `comportement` (d'une période) : `pose` — elle descend en séances ;
-- `interrompt` — période spéciale, les règles n'y posent rien ; `rien`.
-- `systeme` : le socle en connaît le sens ; seul le libellé se règle.
-- L'Atelier reste une *Nature* de l'Agenda (Sadik : « ça lui convient mieux »).
--
-- **Additive** pour le code en ligne (les valeurs existantes restent
-- valides), passée avant la bascule qui l'emploie.

CREATE TABLE IF NOT EXISTS natures_du_temps (
  id              text PRIMARY KEY,
  libelle         text NOT NULL,
  -- Le libellé dans l'Agenda, s'il diffère : l'échéance du TIPE, le rattrapage d'une colle.
  libelle_agenda  text,
  regle           boolean NOT NULL DEFAULT false,
  periode         boolean NOT NULL DEFAULT false,
  comportement    text NOT NULL DEFAULT 'rien' CHECK (comportement IN ('pose', 'interrompt', 'rien')),
  intervenant     boolean NOT NULL DEFAULT false,
  systeme         boolean NOT NULL DEFAULT false,
  rang            integer NOT NULL DEFAULT 100,
  modifiee_par    text
);

INSERT INTO natures_du_temps (id, libelle, libelle_agenda, regle, periode, comportement, intervenant, systeme, rang) VALUES
  ('cours',         'Cours',                 NULL,                false, false, 'rien',       false, false, 10),
  ('td',            'TD',                    NULL,                false, false, 'rien',       false, false, 20),
  ('tp',            'TP',                    NULL,                false, false, 'rien',       false, false, 30),
  ('preparation',   'Préparation',           NULL,                false, false, 'rien',       true,  false, 40),
  ('atelier',       'Atelier',               NULL,                false, false, 'pose',       false, false, 50),
  ('tipe',          'TIPE',                  'Échéance TIPE',     false, false, 'rien',       false, true,  60),
  ('devoir',        'Devoir surveillé',      NULL,                false, false, 'pose',       false, false, 70),
  ('vacance',       'Vacances',              NULL,                false, false, 'interrompt', false, false, 80),
  ('concentration', 'Concentration',         NULL,                false, false, 'interrompt', false, false, 90),
  ('concours',      'Concours blanc',        NULL,                false, false, 'interrompt', false, false, 100),
  ('trimestre',     'Trimestre',             NULL,                false, false, 'rien',       false, true,  5),
  ('colloscope',    'Colloscope',            NULL,                false, false, 'rien',       false, true,  120),
  ('colle',         'Colle',                 'Colle (rattrapage)', false, false, 'rien',      false, true,  130),
  ('conseil',       'Conseil de classe',     NULL,                false, false, 'pose',       false, true,  140),
  ('simulation',    'Simulation de l’oral',  NULL,                false, false, 'rien',       false, true,  150)
ON CONFLICT (id) DO NOTHING;

-- Les Types de l'emploi du temps.
UPDATE natures_du_temps SET regle = true WHERE id IN ('cours', 'td', 'tp', 'preparation', 'tipe');
-- Les Natures de l'Agenda. Le conseil de classe n'y est plus proposé (24 oct.).
UPDATE natures_du_temps SET periode = true WHERE id IN ('trimestre', 'vacance', 'concentration', 'atelier', 'devoir', 'concours', 'colloscope', 'colle', 'tipe');

ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_type_valide;
ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_type_connu;
ALTER TABLE regles_seance ADD CONSTRAINT regles_type_connu FOREIGN KEY (type) REFERENCES natures_du_temps (id);

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_connu;
ALTER TABLE seances ADD CONSTRAINT seances_type_connu FOREIGN KEY (type) REFERENCES natures_du_temps (id);

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_type_valide;
ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_type_connu;
ALTER TABLE periodes ADD CONSTRAINT periodes_type_connu FOREIGN KEY (type) REFERENCES natures_du_temps (id);
