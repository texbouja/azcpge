-- 0014 — Le trimestre découpe l'année ; il n'y pose rien.
--
-- **Règle du centre, arbitrée par Sadik le 19 sept. :** « le trimestre a un
-- statut particulier, il est valable pour toutes les classes et n'implique
-- aucune action vers EDT ou Calendrier. Les autres oui, ils s'insèrent dans
-- les deux. »
--
-- La distinction est juste et elle tient à ce que les objets **sont** : des
-- vacances, un concours blanc, un conseil **ont lieu** — ils occupent des
-- heures, entrent dans les emplois du temps et sonnent dans les téléphones.
-- Un trimestre n'a pas lieu : il **encadre** ce qui a lieu. L'intégrer
-- produirait quatre-vingt-dix jours de séances vides dans neuf classes, soit
-- huit cents séances qui ne veulent rien dire.
--
-- **Posé en base et pas seulement dans l'écran.** Un bouton qu'on masque
-- n'empêche pas la route ; et cette règle-là n'est pas une commodité
-- d'affichage, c'est ce qui distingue un découpage d'un événement.

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_trimestre_ne_descend_pas;
ALTER TABLE periodes ADD CONSTRAINT periodes_trimestre_ne_descend_pas
  CHECK (type <> 'trimestre' OR etat = 'planifiee');
