-- 0034 — Le rappel d'appel ne se répète pas (sous-chantier 0.04.2, lot 1).
--
-- **Trente minutes après le début d'une séance dont l'appel n'est pas fait,
-- celui qui la tient reçoit un mail.** Une seule fois : un rappel qui revient
-- toutes les cinq minutes devient un bruit qu'on filtre, et le jour où il
-- compte vraiment, plus personne ne le lit.
--
-- **D'où cette colonne.** Sans elle, la vérification périodique n'a aucun
-- moyen de savoir qu'elle a déjà écrit : elle relit les mêmes séances au
-- passage suivant et renvoie le même message.
--
-- **Elle porte l'instant, pas un drapeau.** Un booléen dirait « envoyé » sans
-- dire quand, et le jour où l'on cherchera pourquoi un professeur n'a rien
-- reçu, c'est l'heure qu'on voudra lire. Un instant se date d'ailleurs comme
-- `appel_le`, juste à côté, dont il est le pendant.
--
-- Vide veut dire « aucun rappel n'est parti » — jamais « pas besoin ».

ALTER TABLE seances ADD COLUMN rappel_appel_le timestamptz;

COMMENT ON COLUMN seances.rappel_appel_le IS
  'Quand le rappel d''appel est parti, pour ne pas le renvoyer. Vide : aucun '
  'rappel n''est parti — ce qui ne dit rien sur le besoin.';

-- Ce que la vérification périodique vient chercher : les séances commencées,
-- sans appel, sans rappel. L'index partiel ne porte que celles-là — il reste
-- minuscule alors que la table grossit toute l'année.
CREATE INDEX seances_rappel_a_poser ON seances (debut)
  WHERE appel_le IS NULL AND rappel_appel_le IS NULL;
