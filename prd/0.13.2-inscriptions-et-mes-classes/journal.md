# Journal — 0.13.2, Inscriptions et Mes classes

## 24 sept. 2026 — ouverture

**Contradiction — l'import par le staff.** Le draft fait importer les élèves
par le staff ; `rbac_ecrans` ne lui donne qu'`inscriptions:consulter`, et
`import` pas du tout. Posé en question (plan § 6.1).

**Relevé — CLASSE dans la rentrée.** `IMPORT_RENTREE` déclare CLASSE sans
`obligatoire` : un fichier sans la colonne s'ouvre, et chaque carte tombe en
`classe_inconnue`. Le draft la veut bloquante à l'en-tête.

**Relevé — l'organisation de 0.11.** Le plan 0.11 (§ 2) faisait de
l'entrée par classe dans la barre latérale le mécanisme même de la portée.
La portée tient en code (`porteeDeLaPersonne`, correctif 880086ca), pas dans
la barre : les entrées peuvent partir sans rien ouvrir.

## 24 sept. 2026 — réponses de Sadik

**Questions → réponses.** Seul `superStaff` écrit dans *Inscriptions* ; le
staff lit ; le professeur ne voit rien de la section. « Le staff » du draft
désignait la direction. Modifier : cartes à champs éditables pour toutes les
personnes, comme à l'import.

**Relevé — les droits en ligne sont déjà ceux-là** pour `staff`
(`consulter`, lecture), `superStaff` (écrire) et `tutor` (aucune ligne) ;
`admin` y écrit aussi, comme partout. Aucune migration de droits.

**Chemin écarté — l'import des enseignants et de l'administration.** Non
demandé explicitement ; une dizaine de personnes chacun, et un enseignant
porte des affectations (matière × classes) qu'une ligne de tableur rend mal.
Saisie dans la carte.

**Question → réponse.** Sadik confirme : l'import des enseignants et de
l'administration n'est pas critique, les listes sont courtes.

## 24 sept. 2026 — lot 1

**Relevé — l'action renommée.** `rentree` devient `eleves` (déclaration
`IMPORT_ELEVES`, route `/api/sis/import/eleves`) et passe sous
`inscriptions:ecrire` : les mêmes rôles que l'ancien `import:ecrire`
(`superStaff`, `admin`). Les lignes `import` de `rbac_ecrans` ne sont plus
lues ; leur retrait est une migration à part, après la bascule.

**Relevé — la classe d'une personne nouvelle.** L'en-tête CLASSE arrête le
fichier ; une cellule vide arrête aussi la carte d'une personne **nouvelle**
(`classe: manquant`) — elle serait sinon créée sans classe. Pour une personne
reconnue, la cellule vide n'efface rien (0.13).

## 24 sept. 2026 — lot 2

**Relevé — l'écriture reste par personne.** Enregistrer appelle, carte par
carte, les routes existantes (`POST`/`PATCH /api/sis/personnes`, puis
`PUT …/affectations`) : pas de transaction commune, mais une erreur reste sur
sa carte et n'empêche pas les autres. Les reprises de classes de toutes les
cartes s'annoncent ensemble, avant la première écriture.

**Relevé — la prose du formulaire.** `champ_email_aide`,
`champ_mail_secondaire_aide`, `statut_deduit_*`, `champ_statut_eleve_aide`
s'affichaient sous les champs ; ils passent en `title` (`AGENTS.md`).

**Relevé.** La fiche d'une personne ne se lit qu'au premier dépli de sa
carte. La liste se relit sans se vider après un enregistrement, une
invitation ou une synchronisation : une carte en cours de saisie ne perd
rien.

## 24 sept. 2026 — lot 3

**Relevé.** `ecranDeClasse` retiré, et le thème des classes que `sis-app`
glissait après l'annuaire avec lui ; *Mes classes* est l'écran `classes`,
premier de *Scolarité*, même droit. `/api/sis/classes` rendait déjà la
portée de l'appelant : les puces d'un professeur sont ses classes. La
sélection se retient dans le navigateur (`localStorage`, lecture gardée) ;
sans elle, la première classe est cochée.

**Relevé — l'épreuve des permaliens.** `sis-permaliens.test.ts` éprouvait
`ecranDeClasse` ; elle éprouve désormais l'entrée de *Mes classes* dans
*Scolarité*, et garde la leçon du droit propre à `classes`.

## 24 sept. 2026 — lot 4, la recette

**Relevé — en ligne, comptes jetables `epreuve-132-*`, classe `EPREUVE`
(deux élèves), tout détruit ensuite (230 personnes, 9 classes, aucun compte
`epreuve`).** Professeur (`tutor`) : session sans `inscriptions` ;
`GET /api/sis/personnes` → 404, `POST /api/sis/import/eleves` → 404 ;
`/api/sis/classes` → `EPREUVE` seule. *Mes classes*, téléphone et poste :
puce EPREUVE cochée d'office, section, deux cartes ; carte dépliée : adresse,
notes, absences, sans téléphone ni parents ; aucun débord horizontal.

**Contradiction — la recette de la direction et du staff.** `admin@` ne peut
accorder ni `staff` (`m`) ni `superStaff` (`n`) : « not authorized to grant
permissions: jmapCalendarEvent… ». Les cartes éditables d'*Inscriptions*,
Enregistrer, Importer dans *Élèves* et la lecture seule du staff restent à
voir sur un compte réel.

**Relevé — la lecture d'image** a échoué pendant la recette (crochet
injoignable) ; le constat repose sur le texte rendu et la mesure du débord.
