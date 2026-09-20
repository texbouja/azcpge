-- 0018 — Une séance descendue d'une période garde la nature de sa période.
--
-- **Correction de Sadik, 20 sept. :** « pousser depuis Agenda vers EDT dépose
-- un event presque vide, même pas un libellé », et « le vocabulaire des
-- natures dans EDT est pauvre par rapport à celui d'Agenda ».
--
-- Les deux constats n'en font qu'un. L'intégration écrivait `preparation`
-- pour tout ce qu'elle posait, parce que c'était la seule nature du plan des
-- séances qui pût accueillir ce qui n'est pas un cours. Un DS de quatre
-- heures arrivait donc dans l'emploi du temps comme une préparation, sans
-- matière et sans nom : la grille n'avait plus rien à afficher.
--
-- **La nature ne se traduit plus en descendant, elle descend.** Le plan des
-- séances accueille désormais les six natures de période qui posent quelque
-- chose — toutes sauf le trimestre, qui encadre l'année et n'y pose rien
-- (migration 0014).
--
-- Le plan des **règles** ne bouge pas : une règle est ce qui se répète, et
-- des vacances ne se répètent pas.

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances ADD CONSTRAINT seances_type_valide
  CHECK (type IN (
    'cours', 'td', 'tp', 'preparation',
    'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours'
  ));

-- Les séances déjà descendues reprennent la nature de leur période. Trois
-- séances d'un « DS Maths — MP » portaient `preparation` ; elles portent
-- désormais `devoir`, ce qu'elles ont toujours été.
--
-- La condition sur `periode_id` est ce qui protège les 318 préparations
-- venues de règles : celles-là sont des préparations pour de bon.
UPDATE seances s
SET type = p.type
FROM periodes p
WHERE p.id = s.periode_id
  AND s.type <> p.type;
