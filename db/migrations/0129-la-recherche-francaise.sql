-- 0129 — La recherche française (chantier 0.34.1, lot 1).
--
-- La recherche des annonces porte sur le texte intégral, en français, sans
-- égard aux accents : « integrale » trouve « intégrales ». La configuration
-- `francais_sans_accents` est la française, dont les mots passent d'abord
-- par `unaccent`.
--
-- **Additive**, passée avant la bascule.

CREATE EXTENSION IF NOT EXISTS unaccent;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_ts_config WHERE cfgname = 'francais_sans_accents') THEN
    CREATE TEXT SEARCH CONFIGURATION francais_sans_accents (COPY = french);
    ALTER TEXT SEARCH CONFIGURATION francais_sans_accents
      ALTER MAPPING FOR hword, hword_part, word WITH unaccent, french_stem;
  END IF;
END
$$;
