-- 0031 — L'épreuve dit sur quoi elle s'harmonise (chantier 0.04, lot 4).
--
-- L'harmonisation porte l'étendue **effective** des copies sur une fourchette
-- **sur 20**. Les extrêmes effectifs se prélèvent dans la table des notes ; la
-- fourchette d'arrivée, elle, est une décision du centre sur cette épreuve, et
-- il faut bien qu'elle soit écrite quelque part.
--
-- Elle se saisit **avec les notes**, à côté du barème (Sadik, 20 sept.) : ni
-- l'une ni l'autre n'est connue à la programmation, et les deux se décident
-- quand les copies sont là.
--
-- **Vides tant qu'on n'a pas décidé.** Un `0`/`20` posé d'office dirait que le
-- centre a choisi de porter le plus faible à zéro et le meilleur à vingt, ce
-- qui est une décision et non un défaut.
--
-- **Pourquoi l'harmonisation n'est pas facultative.** Le barème est purement
-- informatif : il ne divise rien. C'est donc l'harmonisation, et elle seule,
-- qui fait d'une note brute une note sur 20 — sans fourchette, une épreuve n'a
-- pas de colonne de bulletin où aller.

ALTER TABLE devoirs ADD COLUMN note_min_20 numeric(4, 2);
ALTER TABLE devoirs ADD COLUMN note_max_20 numeric(4, 2);

ALTER TABLE devoirs ADD CONSTRAINT devoirs_fourchette_sur_20
  CHECK (
    (note_min_20 IS NULL AND note_max_20 IS NULL)
    OR (note_min_20 >= 0 AND note_max_20 <= 20 AND note_min_20 < note_max_20)
  );

COMMENT ON COLUMN devoirs.note_min_20 IS
  'Le bas de la fourchette d''arrivée de l''harmonisation. Se saisit avec les '
  'notes ; vide tant que le centre n''a pas décidé. Les deux bornes vont '
  'ensemble — une seule ne définit pas d''échelle.';

COMMENT ON COLUMN devoirs.note_max_20 IS
  'Le haut de la fourchette d''arrivée de l''harmonisation.';
