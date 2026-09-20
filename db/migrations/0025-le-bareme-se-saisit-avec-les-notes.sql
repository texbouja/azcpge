-- 0025 — Le barème se saisit avec les notes, et il n'entre dans aucun calcul
-- (chantier 0.04, arbitrage Sadik du 20 sept.).
--
-- **Il n'est pas connu quand l'événement naît.** Un DS se programme des
-- semaines à l'avance ; sur combien la copie sera notée se décide au moment où
-- le sujet existe. L'exiger à la création obligeait à inventer un 20 qui ne
-- voulait rien dire, et qu'on aurait oublié de corriger.
--
-- **Il est purement informatif.** La formule d'harmonisation n'a besoin que
-- des extrêmes **effectifs** de l'épreuve, et ceux-là se prélèvent dans la
-- table des notes — pas du barème, qu'aucune copie n'atteint forcément. Un
-- calcul qui s'appuierait sur lui produirait une échelle que les notes
-- réelles ne remplissent pas.
--
-- Ce qui est hors périmètre, c'est le **détail** du barème — le découpage par
-- exercice. Le total, lui, se garde : il se lit à côté des notes et dit ce
-- qu'elles valaient.

ALTER TABLE devoirs ALTER COLUMN bareme DROP NOT NULL;

-- La contrainte se refait au lieu de disparaître : un barème peut désormais
-- manquer, il ne peut toujours pas être nul ou négatif.
ALTER TABLE devoirs DROP CONSTRAINT IF EXISTS devoirs_bareme_positif;
ALTER TABLE devoirs ADD CONSTRAINT devoirs_bareme_positif
  CHECK (bareme IS NULL OR bareme > 0);

COMMENT ON COLUMN devoirs.bareme IS
  'Sur combien la copie a été notée. Vide tant que les notes ne sont pas '
  'saisies : il se décide avec le sujet, pas avec la date. Purement '
  'informatif — l''harmonisation lit les extrêmes effectifs des notes, jamais '
  'le barème.';
