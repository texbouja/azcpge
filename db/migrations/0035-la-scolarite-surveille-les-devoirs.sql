-- 0035 — La scolarité surveille les devoirs (chantier 0.04, lot 4.3, règle 33).
--
-- **Elle retrouve l'appel, et pour une seule raison.** Pendant un DS, la
-- surveillance lui revient : les professeurs n'y assistent pas. C'est donc
-- elle qui relève les absents, et sans ce droit elle n'a aucun moyen de le
-- faire — l'élève qui ne compose pas n'existe alors nulle part.
--
-- **Ce n'est pas un retour en arrière sur 0033.** Celle-ci retirait l'appel
-- parce que l'écran des absences le lui proposait sans objet : faire l'appel
-- d'un cours qu'elle ne donne pas. Le geste qu'elle retrouve ici est **un
-- autre geste, à un autre endroit** — dans l'en-tête du devoir, sur l'écran
-- des saisies. L'écran des absences ne le lui repropose pas.
--
-- Le droit ne sait pas distinguer les deux ; l'écran, si. C'est la limite de
-- ce plan-là, et elle est assumée : un droit par écran et par action, pas par
-- circonstance.

INSERT INTO rbac_ecrans (role, ecran, action, acces) VALUES
  ('superStaff', 'absences', 'appeler', 'ecriture'),
  ('staff',      'absences', 'appeler', 'ecriture')
ON CONFLICT DO NOTHING;
