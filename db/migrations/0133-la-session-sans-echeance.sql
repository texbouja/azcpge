-- 0133 — La session sans échéance d'inactivité (chantier 0.15.5).
--
-- Une session de poste partagé avait une échéance à trente minutes, que le
-- battement d'activité repoussait. Le battement retiré, les sessions ouvertes
-- avant la bascule échoiraient dans la demi-heure : elles reçoivent
-- l'échéance de toute session, trente jours depuis leur ouverture. Le cookie,
-- lui, meurt toujours avec le navigateur.
--
-- Les sessions « voir comme » gardent leur échéance propre.
--
-- **Données seules**, passée **après** la bascule : avant, le battement de
-- l'ancien code ramènerait l'échéance à trente minutes.

UPDATE identite.session
   SET expires_at = created_at + interval '30 days'
 WHERE impersonated_by IS NULL
   AND expires_at > now()
   AND expires_at < created_at + interval '30 days'
   AND expires_at < now() + interval '31 minutes';
