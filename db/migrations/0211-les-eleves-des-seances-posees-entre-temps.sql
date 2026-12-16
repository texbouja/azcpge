-- **Les séances posées entre 0210 et la bascule du lot 2** (0.22.23) :
-- l'ancien code ne remplissait pas `seances_eleves`. Une séance `colle` ou
-- `simulation` sans élève reçoit les membres de son groupe inscrits dans sa
-- classe. Rejouable : seules les séances vides sont touchées.
INSERT INTO seances_eleves (seance_id, personne_id)
SELECT s.id, m.personne_id
FROM seances s
JOIN cohortes_membres m ON m.cohorte_id = s.cohorte_id
JOIN inscriptions i ON i.personne_id = m.personne_id AND i.classe_id = s.classe_id AND i.annee = s.annee
WHERE s.type IN ('colle', 'simulation')
  AND NOT EXISTS (SELECT 1 FROM seances_eleves x WHERE x.seance_id = s.id)
ON CONFLICT DO NOTHING;

DO $$
DECLARE
  vides integer;
BEGIN
  SELECT count(*) INTO vides FROM seances s
    WHERE s.type IN ('colle', 'simulation') AND NOT EXISTS (SELECT 1 FROM seances_eleves x WHERE x.seance_id = s.id);
  RAISE NOTICE 'seances_eleves : % séance(s) de colle ou de simulation sans élève', vides;
END $$;
