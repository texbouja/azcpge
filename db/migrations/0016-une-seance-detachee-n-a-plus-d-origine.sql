-- 0016 — Une séance détachée n'a plus d'origine, et c'est légitime.
--
-- La contrainte `seances_origine` posée en 0010 exigeait qu'une séance vienne
-- toujours d'une règle ou d'une période. Elle était fausse d'un cas, et ce cas
-- est précisément celui qu'on a construit pour protéger l'histoire :
--
--   retirer une règle **détache** les séances qui ont déjà servi — appel fait,
--   ou reprise à la main — au lieu de les détruire. Détachée, la séance ne
--   vient plus de rien : elle est ce qui a eu lieu.
--
-- Le défaut était **latent** : il n'apparaissait qu'en retirant une règle dont
-- au moins une séance portait un appel, cas qu'aucune épreuve n'avait encore
-- produit. La scission des séances de quatre heures l'a révélé, et il aurait
-- sinon mordu la première fois qu'une scolarité aurait corrigé un emploi du
-- temps déjà commencé.
--
-- La contrainte dit désormais ce qui est vrai : une séance vient d'une règle,
-- d'une période, **ou elle a été détachée**.

ALTER TABLE seances DROP CONSTRAINT IF EXISTS seances_origine;
ALTER TABLE seances ADD CONSTRAINT seances_origine
  CHECK (regle_id IS NOT NULL OR periode_id IS NOT NULL OR detachee);
