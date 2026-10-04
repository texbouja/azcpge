-- 0111 — La cause d'une invitation refusée (chantier 0.18, lot 1).
--
-- Une invitation refusée ne laissait sa cause que dans les traces, qui sont
-- l'audit et non l'écran. La carte de la personne la montre désormais :
-- posée au refus, effacée à l'invitation suivante qui part.
--
-- **Additive**, passée avant la bascule qui l'emploie.

ALTER TABLE personnes ADD COLUMN IF NOT EXISTS invitation_refus text;

-- Les refus déjà constatés, pour qui n'a jamais été invité depuis.
UPDATE personnes p SET invitation_refus = t.detail
  FROM (SELECT DISTINCT ON (objet_id) objet_id, detail FROM traces
         WHERE objet = 'invitation' AND genre = 'refus' AND objet_id IS NOT NULL
         ORDER BY objet_id, quand DESC) t
 WHERE t.objet_id = p.id AND p.etat_invitation = 'jamaisInvitee' AND p.invitation_refus IS NULL;
