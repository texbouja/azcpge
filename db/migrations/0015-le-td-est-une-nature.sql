-- 0015 — Le TD est une nature à part.
--
-- **Correction de Sadik, 19 sept. :** « dans l'ancienne nomenclature,
-- "préparation" tenait pour Préparation et TD. C'était une erreur
-- d'appréciation de ma part, les deux sont de natures différentes. »
--
-- **Rien à reclasser.** Les 318 séances de `preparation` reprises de cpgesis
-- commencent **toutes** à 20 h, et leurs 12 règles sont toutes 20 h – 22 h —
-- le créneau que Sadik donne pour la préparation. Aucune n'était donc un TD
-- déguisé : l'ajout est purement additif, et l'erreur d'appréciation n'a rien
-- abîmé en base. Elle aurait abîmé la suite.

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances ADD CONSTRAINT seances_type_valide
  CHECK (type IN ('cours', 'td', 'tp', 'preparation'));

ALTER TABLE regles_seance DROP CONSTRAINT IF EXISTS regles_type_valide;
ALTER TABLE regles_seance ADD CONSTRAINT regles_type_valide
  CHECK (type IN ('cours', 'td', 'tp', 'preparation'));
