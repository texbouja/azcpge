-- 0054 — Le rattrapage de colle, événement de l'Agenda (chantier 0.22, lot 4).
--
-- **Une colle qui n'a pas eu lieu se rattrape** — un jour férié, une absence
-- du colleur. Sadik : le rattrapage est un événement *Colle* de l'Agenda,
-- posé par le staff, attaché à **une classe et à un ou plusieurs groupes de
-- colle** — là où les autres événements ne portent que des classes. Il se
-- **publie** comme un DS ; publié, il entre dans le flux des colles.
--
-- Ce qui lui est propre vit à côté de la période, comme la face d'un DS vit
-- dans `devoirs` : le colleur, la salle, la publication, les groupes. La
-- matière est celle de la période (`periodes.matiere_id`).
--
-- **La colle n'est pas une séance** : aucune n'en descend.
--
-- **Additive**, passée avant la bascule.

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_type_valide;
ALTER TABLE periodes ADD CONSTRAINT periodes_type_valide
  CHECK (type IN ('trimestre', 'vacance', 'concentration', 'conseil', 'atelier', 'devoir', 'concours', 'colloscope', 'colle'));

ALTER TABLE periodes DROP CONSTRAINT IF EXISTS periodes_colle_ne_descend_pas;
ALTER TABLE periodes ADD CONSTRAINT periodes_colle_ne_descend_pas
  CHECK (type <> 'colle' OR etat = 'planifiee');

CREATE TABLE IF NOT EXISTS colles_rattrapages (
  periode_id text PRIMARY KEY REFERENCES periodes(id) ON DELETE CASCADE,
  colleur_id text REFERENCES personnes(id),
  -- Ce que le staff a écrit, tel quel.
  salle text,
  -- Vide tant que le rattrapage n'est pas publié : c'est ce vide qui dit
  -- « pas encore dans le flux ».
  publie_le timestamptz,
  publie_par text
);

-- Les groupes de colle visés, par leur nom dans la classe de la période
-- (`inscriptions.groupe_colle`).
CREATE TABLE IF NOT EXISTS periodes_groupes_colle (
  periode_id text NOT NULL REFERENCES periodes(id) ON DELETE CASCADE,
  groupe text NOT NULL,
  PRIMARY KEY (periode_id, groupe),
  CONSTRAINT periodes_groupes_colle_nom CHECK (length(groupe) BETWEEN 1 AND 20 AND groupe = upper(btrim(groupe)))
);
