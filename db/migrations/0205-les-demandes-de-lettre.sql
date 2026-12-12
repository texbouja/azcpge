-- 0205 — Les demandes de lettre (chantier 0.97, lots 3 à 5).
--
-- Une demande — de la direction ou de l'élève — et la lettre qu'elle
-- devient : son état, et où vivent son document et son PDF (le Files de
-- l'enseignant). **Additive** : une table neuve, vide. Les droits des
-- enseignants et des élèves viennent à part (0206), une fois le code en
-- ligne : sans lui, l'écran leur montrerait une page qui ne les attend pas.

CREATE TABLE IF NOT EXISTS reco_demandes (
  id text PRIMARY KEY,
  annee text NOT NULL,
  eleve_id text NOT NULL REFERENCES personnes(id),
  enseignant_id text NOT NULL REFERENCES personnes(id),
  organisme_id text NOT NULL REFERENCES reco_organismes(id),
  precision text,
  date_limite text,
  origine text NOT NULL,
  etat text NOT NULL,
  demandee_par text NOT NULL,
  demandee_le timestamptz NOT NULL DEFAULT now(),
  repondu_le timestamptz,
  modele_id text REFERENCES reco_modeles(id),
  lettre_compte text,
  lettre_noeud text,
  pdf_noeud text,
  remise_le timestamptz
);
CREATE INDEX IF NOT EXISTS reco_demandes_eleve ON reco_demandes (annee, eleve_id);
CREATE INDEX IF NOT EXISTS reco_demandes_enseignant ON reco_demandes (annee, enseignant_id);
