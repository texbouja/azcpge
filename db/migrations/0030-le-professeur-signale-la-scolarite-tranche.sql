-- 0030 — Le professeur signale, la scolarité tranche (chantier 0.04, règle 2).
--
-- **Il ne perd pas la vue, il perd la plume.** La saisie revient à la
-- scolarité (règle 1) ; le professeur qui voit une note fausse ne la corrige
-- pas, il la **signale**. Deux personnes qui corrigent la même note finissent
-- par se contredire, et le conflit se règle entre humains, pas entre versions.
--
-- **Une demande, pas une version.** On ne garde pas deux notes en attendant
-- l'arbitrage : la note reste celle qui est saisie, et la demande vit à côté.
-- Sinon il faudrait décider, à chaque lecture, laquelle des deux compte — et
-- tout ce qui lit une note (moyenne, rang, bulletin) aurait à trancher.
--
-- **Ce qui est demandé s'écrit.** `valeur_proposee` porte ce que le
-- professeur croit juste. Sans elle, la scolarité devrait le rappeler pour
-- savoir quoi mettre, et l'écrit ne servirait à rien.

CREATE TABLE rectifications (
  id text PRIMARY KEY,

  -- La note visée. Elle existe forcément : on ne réclame pas contre une copie
  -- qui n'a pas été corrigée.
  note_id text NOT NULL REFERENCES notes(id) ON DELETE CASCADE,

  demandee_par text NOT NULL REFERENCES personnes(id),
  demandee_le timestamptz NOT NULL DEFAULT now(),

  -- Ce que le professeur croit juste, et pourquoi.
  valeur_proposee numeric(6, 2),
  absent_propose boolean NOT NULL DEFAULT false,
  motif text,

  -- `demandee` | `acceptee` | `refusee`. La demande ne disparaît pas quand
  -- elle est tranchée : c'est la trace du désaccord, et elle se relit.
  etat text NOT NULL DEFAULT 'demandee',
  tranchee_par text REFERENCES personnes(id),
  tranchee_le timestamptz,

  CONSTRAINT rectifications_etat_valide
    CHECK (etat IN ('demandee', 'acceptee', 'refusee')),

  -- Absent **ou** noté, comme la note elle-même : une demande qui ne dirait
  -- rien ne se tranche pas.
  CONSTRAINT rectifications_absent_ou_notee
    CHECK ((absent_propose AND valeur_proposee IS NULL) OR
           (NOT absent_propose AND valeur_proposee IS NOT NULL)),

  CONSTRAINT rectifications_valeur_positive
    CHECK (valeur_proposee IS NULL OR valeur_proposee >= 0),

  -- Tranchée veut dire datée et signée ; en attente veut dire ni l'un ni
  -- l'autre. Un état sans son auteur serait un verdict que personne n'a rendu.
  CONSTRAINT rectifications_tranchee_signee
    CHECK ((etat = 'demandee' AND tranchee_le IS NULL AND tranchee_par IS NULL) OR
           (etat <> 'demandee' AND tranchee_le IS NOT NULL))
);

COMMENT ON TABLE rectifications IS
  'Une demande de rectification : le professeur signale, la scolarité tranche. '
  'La note ne bouge pas tant que la demande n''est pas acceptée — sinon tout '
  'ce qui lit une note aurait à choisir entre deux.';

CREATE INDEX rectifications_note ON rectifications (note_id);
-- Ce qui attend un arbitrage, c'est ce que la scolarité vient chercher.
CREATE INDEX rectifications_en_attente ON rectifications (etat) WHERE etat = 'demandee';

-- **Une seule demande en attente par note.** Deux demandes concurrentes sur
-- la même copie rendraient l'arbitrage ambigu : laquelle accepte-t-on ?
CREATE UNIQUE INDEX rectifications_une_en_attente
  ON rectifications (note_id) WHERE etat = 'demandee';
