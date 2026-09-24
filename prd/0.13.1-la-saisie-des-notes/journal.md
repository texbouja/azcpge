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

## 24 sept. 2026 — lot 1

**Contradiction — la note gelée.** Le plan prévoyait de refuser une note
« gelée ». Rien ne gèle une note : `PUT /notes` n'en teste aucun, et le gel
porte sur les moyennes (0032, 0041). Contrôle retiré du plan.

**Contradiction — qui saisit.** `rbac_ecrans` : `notes:saisir` à
`superStaff` et `admin` ; `tutor` n'a que `consulter` et `rectifier`. La
saisie reste à la direction ; plan § 2 précisé.

**Relevé — la valeur en base.** `numeric(6,2)` rend `14.50` ; la carte porte
`14.5`. Comparées telles quelles, une note intacte passait pour changée
(épreuve `lib/__tests__/import-notes.test.ts`) : la valeur de base se
normalise avant comparaison.

**Relevé.** `POST /api/sis/devoirs/[id]/notes` ajouté à côté du `GET` (même
`lEpreuve`, même `laRegarde`) : cartes de la base, fichier porté, réglage
par `faceJugeeLisible`/`jugerLeDevoir` (les contrôles du `PATCH` du devoir),
écriture en une transaction. `correcteursPossibles` rend aussi l'adresse.
Le `PUT` case par case reste, inutilisé par l'écran.

## 24 sept. 2026 — lot 2

**Contradiction — `abs` et la règle 33.** `CaseDeNote` ne cochait plus
l'absence : elle se constate à l'appel du DS, dans le sous-système des
absences. `abs` (réponse de Sadik) écrit `notes.absent` sans passer par
l'appel ; l'absence ainsi saisie n'entre ni aux justifications ni au bilan.
Laissé tel que tranché ; à signaler à Sadik.

**Relevé.** `Reglage` (`PATCH` à la sortie du champ) et `CaseDeNote`
(`PUT` par case) retirés de l'écran : les trois champs sont dans
`SaisieDesNotes` et partent avec Enregistrer. La feuille ne fait plus que
lire, et se relit après chaque enregistrement.

## 24 sept. 2026 — lot 3, la recette

**Relevé — sur la base réelle, sans écrire.** Épreuve de mathématiques du
12 sept. (86 élèves, tous avec leur code ; correcteurs BASSO, HAMANI,
NAJMEDDINE). Saisie : 86 cartes, toutes inchangées. Import d'un CSV à `;`
(`ID INSCRIPTION`, virgule décimale) : ligne par code → note et correcteur
portés ; par nom et prénom → `abs` ; `21` sur 20 → `note_hors_bareme` ;
`INCONNU Personne` → carte à part, `hors_epreuve` ; deuxième ligne du même
code → `doublon_dans_le_fichier` ; `Monsieur Personne` →
`correcteur_hors_liste`. Rien d'écrit.

**Relevé — les barèmes en base.** Les 40 épreuves de l'année n'ont pas de
barème : aucune note n'est « hors barème » tant que la note globale n'est pas
renseignée dans la section.

**Contradiction — la recette à l'écran.** `notes:saisir` n'est qu'à
`superStaff` et `admin`, qu'`admin@` ne peut accorder à un compte jetable
(même constat que 0.13, lot 5). La section, l'enregistrement et le
téléphone restent à voir sur un compte de la direction.
