-- 0053 — La fenêtre du colloscope, nature de l'Agenda (chantier 0.22, lot 4).
--
-- **Les colles ont leurs propres bornes**, par classe : une deuxième année
-- s'arrête mi-février. La fenêtre se pose comme une période de l'Agenda,
-- attachée aux classes, et les semaines de colle s'en calculent, vacances de
-- l'Agenda retirées (`lib/sis/colles-dates.ts`).
--
-- **Elle encadre, elle ne pose rien**, comme le trimestre (0014) : les colles
-- se calculent, aucune séance n'en descend. La base le refuse comme elle le
-- refuse au trimestre.
--
-- **Additive**, passée avant la bascule : le code en ligne n'écrit que les
-- natures qu'il connaît.

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_type_valide;
ALTER TABLE periodes ADD CONSTRAINT periodes_type_valide
  CHECK (type IN ('trimestre', 'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours', 'colloscope'));

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_colloscope_ne_descend_pas;
ALTER TABLE periodes ADD CONSTRAINT periodes_colloscope_ne_descend_pas
  CHECK (type <> 'colloscope' OR etat = 'planifiee');
