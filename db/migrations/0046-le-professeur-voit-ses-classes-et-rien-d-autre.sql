-- 0046 — Le professeur voit ses classes, et rien d'autre (correctif).
--
-- **Ce que 0043 a ouvert sans le vouloir.** Pour donner l'écran *Classes* au
-- professeur, on lui a accordé `inscriptions consulter` — « la même action
-- que la scolarité, la restriction se décide en code sur la portée »
-- (plan 0.11, §3). La restriction a bien été écrite dans la route neuve
-- (`/api/sis/classes/[classeId]/fiches`), mais cette action ouvre **aussi**
-- tout ce que l'annuaire servait déjà :
--
--   · `/api/sis/personnes` — la liste de n'importe quelle classe ou de
--     n'importe quel groupe (candidats, enseignants, administration), avec
--     `telephone`, `mailSecondaire` et `rang_admission` ;
--   · `/api/sis/personnes/[id]` — la fiche entière de n'importe qui ;
--   · les entrées *Candidats*, *Élèves*, *Enseignants*, *Administration* et
--     *Import* dans la barre latérale.
--
-- C'est exactement ce que le plan interdisait au professeur — « ni
-- téléphone, ni informations des parents ». Le droit a été donné large et
-- refermé à un seul endroit.
--
-- **Le correctif : un droit à soi.** `classes` devient un écran du RBAC.
-- Le professeur l'obtient ; il perd `inscriptions`. Ceux qui tiennent le
-- temps l'obtiennent aussi, puisqu'ils ouvrent les mêmes cartes — pour eux
-- rien ne change, ils gardent `inscriptions` par ailleurs.
--
-- La leçon, pour le prochain qui hésitera : **une action RBAC ouvre tout ce
-- qui la nomme**, pas seulement la route qu'on est en train d'écrire.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('tutor',      'classes', 'consulter', 'lecture'),
  ('staff',      'classes', 'consulter', 'lecture'),
  ('superStaff', 'classes', 'consulter', 'lecture'),
  ('admin',      'classes', 'consulter', 'ecriture')
ON CONFLICT DO NOTHING;

DELETE FROM rbac_ecrans WHERE role = 'tutor' AND ecran = 'inscriptions';
