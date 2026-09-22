-- 0041 — Le gel arrête les tuples, pas la moyenne (chantier 0.04, lots 8-9).
--
-- **`moyennes_gelees` n'est pas censé exister.** Une moyenne se recalcule au
-- moment de son import dans le bulletin (règle 3) ; elle ne peut donc pas
-- être elle-même la chose qu'on gèle. Ce qui se verrouille, ce sont les
-- entrées les plus fines qui **servent** à la calculer : la note d'un devoir,
-- déjà harmonisée, et le coefficient qu'il portait — le tuple, pas la sortie.
--
-- Cette table datait du lot 4.1, avant que le conseil n'existe : elle gelait
-- par un geste manuel de la scolarité, en préliminaire au conseil. Le conseil
-- posé (lot 7-8), le gel est devenu **la conséquence de sa clôture**, pas un
-- acte séparé — d'où sa retraite ici, et `notes.geler` avec elle : rien ne
-- distingue plus « geler » de « valider ».
DROP TABLE IF EXISTS moyennes_gelees;

DELETE FROM rbac_ecrans WHERE ecran = 'notes' AND action = 'geler';

-- **Une ligne par (conseil, élève, devoir)**, et seulement pour les devoirs
-- qui pèsent réellement dans la moyenne de leur matière ce trimestre-là — un
-- devoir sans note pour cet élève, ou de coefficient nul, ne pesait déjà rien
-- avant le gel (règle 5), et n'en laisse donc aucune trace ici.
--
-- **La note est déjà harmonisée**, jamais la brute : l'harmonisation porte
-- sur l'épreuve entière, toutes classes confondues (règle 4), et ne geler que
-- la brute laisserait un bulletin déjà validé dériver si une autre classe —
-- dont le conseil n'est pas clos — voit sa copie corrigée après coup.
CREATE TABLE conseils_notes_gelees (
  id text PRIMARY KEY,

  conseil_id text NOT NULL REFERENCES conseils(id) ON DELETE CASCADE,
  personne_id text NOT NULL REFERENCES personnes(id),
  devoir_id text NOT NULL REFERENCES devoirs(id),
  -- Recopiée pour le rassemblement par matière — le devoir ne change pas de
  -- matière une fois gelé.
  matiere_id text NOT NULL REFERENCES matieres(id),

  note numeric(5, 2) NOT NULL,
  coefficient numeric(6, 2) NOT NULL,

  gelee_le timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT conseils_notes_gelees_sur_20 CHECK (note >= 0 AND note <= 20),
  CONSTRAINT conseils_notes_gelees_coefficient_positif CHECK (coefficient > 0)
);

COMMENT ON TABLE conseils_notes_gelees IS
  'Ce que la clôture d''un conseil a arrêté : la note harmonisée d''un devoir '
  'et son coefficient, par élève. La moyenne, elle, ne se stocke jamais — '
  'elle se recalcule à chaque lecture depuis ces tuples (règle 3).';

CREATE UNIQUE INDEX conseils_notes_gelees_unique
  ON conseils_notes_gelees (conseil_id, personne_id, devoir_id);

-- Ce que le bulletin vient chercher : un élève de ce conseil.
CREATE INDEX conseils_notes_gelees_conseil ON conseils_notes_gelees (conseil_id, personne_id);
-- Ce que le rassemblement par matière vient chercher.
CREATE INDEX conseils_notes_gelees_matiere ON conseils_notes_gelees (conseil_id, matiere_id);
