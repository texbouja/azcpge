-- **Montrer les solutions** (Sadik, 20 nov. 2026).
--
-- Un sujet s'écrit une fois, ses solutions dans des encadrés `[!solution]` ;
-- la publication dit si ses lecteurs les voient. Fausse, le socle retire
-- les solutions du texte qu'il sert, avant qu'il parte.
-- Additive : vraie par défaut, rien ne change pour ce qui est publié.
ALTER TABLE lms_publications ADD COLUMN IF NOT EXISTS solutions boolean NOT NULL DEFAULT true;
