-- 0033 — L'appel est un geste de classe (chantier 0.04, lot 4.2).
--
-- **Faire l'appel, c'est cocher les absents devant les élèves.** Cela se fait
-- en salle, par qui tient la séance. La scolarité ne l'a jamais fait et ne le
-- fera pas : lui ouvrir l'action, c'était lui proposer un geste sans objet, et
-- l'écran des absences lui affichait une section entière qui ne la concernait
-- pas.
--
-- **Ce qu'elle garde, elle le garde entier** : elle consulte les absences de
-- tout le centre, et elle seule les justifie (règle du chantier 0.03). Perdre
-- l'appel ne lui retire aucune vue — cela lui retire un bouton qui mentait.
--
-- `admin` n'est pas touché : ce rôle n'est pas un poste, c'est
-- l'administration applicative, qui porte toutes les actions pour pouvoir
-- réparer. Lui retirer l'appel le laisserait sans recours le jour où une
-- séance se bloquerait.

DELETE FROM rbac_ecrans
  WHERE role = 'superStaff' AND ecran = 'absences' AND action = 'appeler';
