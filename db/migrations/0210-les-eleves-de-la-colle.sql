-- **La séance de colle porte ses élèves** (0.22.23, lot 1 ; Sadik, 16 déc.
-- 2026). Jusqu'ici, la liste se lisait dans le groupe de la séance, qui n'a
-- pas de mémoire : changer un groupe changeait ses colles passées. Elle se
-- fige ici, depuis les groupes du T1 encore intacts.
--
-- Chaque séance `colle` ou `simulation` reçoit l'union de ce qui la désigne :
-- les membres de son groupe inscrits dans sa classe cette année-là ; qui y a
-- une présence ; qui y a une évaluation ou une planche (même créneau, même
-- semaine).
--
-- **Additive** : le code en service l'ignore ; elle passe avant la bascule,
-- et avant que quiconque touche un groupe du T1.
CREATE TABLE IF NOT EXISTS seances_eleves (
  seance_id   text NOT NULL REFERENCES seances(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),
  PRIMARY KEY (seance_id, personne_id)
);
CREATE INDEX IF NOT EXISTS seances_eleves_personne ON seances_eleves (personne_id);

INSERT INTO seances_eleves (seance_id, personne_id)
SELECT s.id, m.personne_id
FROM seances s
JOIN cohortes_membres m ON m.cohorte_id = s.cohorte_id
JOIN inscriptions i ON i.personne_id = m.personne_id AND i.classe_id = s.classe_id AND i.annee = s.annee
WHERE s.type IN ('colle', 'simulation')
UNION
SELECT s.id, p.personne_id
FROM seances s
JOIN presences p ON p.seance_id = s.id
WHERE s.type IN ('colle', 'simulation')
UNION
SELECT s.id, e.eleve_id
FROM seances s
JOIN colles_evaluations e ON e.creneau_id = s.creneau_colle_id AND e.semaine = date_trunc('week', s.debut)::date
JOIN personnes pe ON pe.id = e.eleve_id
WHERE s.type IN ('colle', 'simulation')
UNION
SELECT s.id, pl.eleve_id
FROM seances s
JOIN colles_planches pl ON pl.creneau_id = s.creneau_colle_id AND pl.semaine = date_trunc('week', s.debut)::date
JOIN personnes pe ON pe.id = pl.eleve_id
WHERE s.type IN ('colle', 'simulation')
ON CONFLICT DO NOTHING;

DO $$
DECLARE
  total integer;
  vides integer;
  lignes integer;
BEGIN
  SELECT count(*) INTO total FROM seances WHERE type IN ('colle', 'simulation');
  SELECT count(*) INTO vides FROM seances s
    WHERE s.type IN ('colle', 'simulation') AND NOT EXISTS (SELECT 1 FROM seances_eleves x WHERE x.seance_id = s.id);
  SELECT count(*) INTO lignes FROM seances_eleves;
  RAISE NOTICE 'seances_eleves : % séances de colle ou de simulation, % sans élève, % lignes', total, vides, lignes;
END $$;
