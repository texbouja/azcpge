-- 0095 — La démonstration (chantier 0.16, lot 2).
--
-- Une classe et des personnes fictives, pour montrer la plateforme. Marquées
-- ici, elles n'apparaissent dans aucun écran réel ; les comptes de
-- démonstration ne voient qu'elles.
--
-- **Additive.**

ALTER TABLE classes ADD COLUMN IF NOT EXISTS demonstration boolean NOT NULL DEFAULT false;
ALTER TABLE personnes ADD COLUMN IF NOT EXISTS demonstration boolean NOT NULL DEFAULT false;
