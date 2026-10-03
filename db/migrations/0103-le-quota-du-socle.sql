-- 0103 — Le quota du socle (chantier 0.10.4, lot 2).
--
-- Ce qu'une personne dépose par l'application, hors courrier : ses fichiers
-- (*Files*) et ses pièces du LMS. 250 Mo par élève, 1 Go par enseignant ;
-- le staff n'en a pas (Sadik, 3 oct.). Le courrier reste borné par le
-- plafond de Stalwart (0102).
--
-- La dernière mesure de chacun se garde : aucun compte de service ne lit les
-- fichiers de tous, et le module des plafonds (lot 5) doit pouvoir dire qui
-- approche.
--
-- **Additive**, passée avant la bascule.

INSERT INTO parametres (cle, valeur, modifie_par) VALUES
  ('quota_eleve_octets', '262144000', 'migration 0103'),
  ('quota_enseignant_octets', '1073741824', 'migration 0103')
ON CONFLICT (cle) DO NOTHING;

CREATE TABLE IF NOT EXISTS quotas_mesures (
  adresse text PRIMARY KEY,
  files bigint NOT NULL,
  lms bigint NOT NULL,
  mesuree_le timestamptz NOT NULL DEFAULT now()
);
