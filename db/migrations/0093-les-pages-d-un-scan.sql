-- 0093 — Les pages d'un scan (chantier 0.27).
--
-- Un scan assemble au plus ce nombre de pages en un PDF. Sadik : cinq, et le
-- nombre se règle dans Paramètres › SIS › Centre, comme le délai de
-- justification.
--
-- **Additive.**

INSERT INTO parametres (cle, valeur, modifie_par)
VALUES ('scan_pages_max', '5', 'migration 0093')
ON CONFLICT (cle) DO NOTHING;
