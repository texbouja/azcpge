-- 0043 — Le professeur ouvre Classes (chantier 0.11, §2 et §3 du plan).
--
-- **La même action que la scolarité** : `inscriptions consulter`. Ce qui
-- distingue la carte que voit le professeur — sans téléphone, sans les
-- informations des parents — se décide en code, sur sa portée, pas par une
-- action RBAC séparée : il n'y a rien de nouveau à autoriser sur les
-- moyennes et les absences, qu'il voit déjà ailleurs (règle 29). La seule
-- information réellement neuve est l'adresse email de l'élève.
INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor', 'inscriptions', 'consulter', 'lecture')
ON CONFLICT DO NOTHING;
