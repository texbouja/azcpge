-- 0056 — La colle est une séance (chantier 0.22, lot 3.1).
--
-- **Sadik, 27 sept.** : « une colle EST une séance », d'un genre à part — un
-- colleur et un lieu fixes, des élèves qui tournent. Le colloscope la tient à
-- part des emplois du temps pour cette raison-là ; son *Intégrer* la fait
-- descendre dans l'emploi du temps de sa classe.
--
-- **Ce que la séance ne savait pas porter.** Son professeur se déduit de
-- l'affectation classe + matière : pour une colle, ce serait le professeur de
-- la classe, pas le colleur — il est donc **nommé**. Son `groupe_id` est le
-- groupe de **TP**, que la feuille d'appel filtre : le groupe de colle a sa
-- propre colonne. Et elle vient d'un créneau du colloscope, qu'un ré-import
-- remplace : le lien se relâche (`SET NULL`), *Intégrer* le renoue.
--
-- **Le colloscope garde ses actes** : quand il a été corrigé, intégré,
-- publié. « Modifié depuis l'intégration » se lit en les comparant.
--
-- **Additive** (colonnes nulles, contraintes élargies), passée avant la
-- bascule.

ALTER TABLE seances ADD COLUMN IF NOT EXISTS colleur_id text REFERENCES personnes(id);
ALTER TABLE seances ADD COLUMN IF NOT EXISTS groupe_colle text;
ALTER TABLE seances ADD COLUMN IF NOT EXISTS creneau_colle_id text REFERENCES colles_creneaux(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS seances_colleur ON seances (colleur_id);

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_type_valide;
ALTER TABLE seances ADD CONSTRAINT seances_type_valide
  CHECK (type IN (
    'cours', 'td', 'tp', 'preparation',
    'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours',
    'colle'
  ));

-- Une colle vient du colloscope de sa classe, même quand un ré-import a
-- remplacé son créneau.
ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_origine;
ALTER TABLE seances ADD CONSTRAINT seances_origine
  CHECK (regle_id IS NOT NULL OR periode_id IS NOT NULL OR detachee OR type = 'colle');

ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS modifie_le timestamptz;
ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS integre_le timestamptz;
ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS publie_le timestamptz;
ALTER TABLE colloscopes ADD COLUMN IF NOT EXISTS publie_par text;
