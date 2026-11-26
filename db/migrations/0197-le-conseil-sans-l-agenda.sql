-- **Le conseil sans l'Agenda** (0.04.13 ; Sadik, 26 nov. 2026 : « L'écran
-- ne montre rien sous prétexte que l'agenda ne contient aucun conseil. Or
-- l'agenda n'a pas de nature Conseil »).
--
-- Un conseil existe par trimestre et par niveau ; il ne naît plus d'un
-- événement. L'événement devient facultatif, le niveau s'écrit. Aucun
-- conseil n'existe en base (26 nov.) : rien à reprendre.
ALTER TABLE conseils ALTER COLUMN periode_id DROP NOT NULL;
ALTER TABLE conseils ADD COLUMN IF NOT EXISTS niveau text;
CREATE UNIQUE INDEX IF NOT EXISTS conseils_niveau_unique ON conseils (annee, trimestre, niveau) WHERE niveau IS NOT NULL;
