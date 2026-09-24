# Journal — 0.13.1, la saisie des notes

## 24 sept. 2026 — ouverture

**Relevé — les trois notes du titre.** Elles existent déjà sur le devoir :
`devoirs.bareme` (la note globale, nullable depuis 0025, « se décide avec le
sujet »), `note_min_20` et `note_max_20` (la fourchette d'arrivée de
l'harmonisation). Réglées aujourd'hui par `Reglage`
(`components/sis/devoirs.tsx`), `PATCH` à la sortie du champ.

**Relevé — l'écriture actuelle.** `PUT /api/sis/devoirs/[id]/notes`, une
personne à la fois ; correcteur contrôlé contre `correcteursPossibles`
(liste fermée) ; une ligne sans valeur ni absence refusée par la base
(`notes_absent_ou_notee`). L'écran : `Feuille`, `CaseDeNote`, `Signalement`,
`AArbitrer`, `ModaleAppel`.

**Contradiction — l'enregistrement case par case.** Le draft veut un bouton
Enregistrer ; aujourd'hui chaque case part seule. Le plan (§ 4) retient le
bouton et le pose en question (§ 6.4).

## 24 sept. 2026 — réponses de Sadik

**Questions → réponses.** NOM et PRÉNOM en deux colonnes (la base les
sépare ; seul Stalwart les réunit dans `description`) ; ID = code
d'inscription, transmis (`~/codes_eleves.xlsx`) ; absence `abs` ;
enregistrement global et volontaire, pour éviter les allers-retours vers la
base pendant la correction.
