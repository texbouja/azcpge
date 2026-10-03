-- 0104 — La mesure à refaire (chantier 0.10.4, lot 4).
--
-- La jauge du rail lit la dernière mesure gardée ; elle ne mesure pas à
-- chaque page. Un dépôt ou un retrait par le socle marque la mesure à
-- refaire : la lecture suivante mesure à nouveau.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE quotas_mesures ADD COLUMN IF NOT EXISTS a_refaire boolean NOT NULL DEFAULT false;
