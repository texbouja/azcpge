# 0.13.2 — Inscriptions et Mes classes

Une suite de 0.13 (`prd/README.md`) : les écrans d'*Inscriptions* passent à
la présentation des cartes, et chacun importe ; l'écran d'une classe
(0.11) devient un seul écran, *Mes classes*, rangé dans *Scolarité*.

## 1. Ce qui existe

**Inscriptions** — quatre entrées de la barre latérale sur un même composant,
`Grille` (`components/sis/grille.tsx`), qui change de portée : Candidats,
Élèves, Enseignants, Administration. Au poste, un **tableau** ; au téléphone,
des cartes. Ajout et modification par `FormulairePersonne`, en fenêtre.
Candidats seul importe (0.13, bouton dans l'écran).

**Import** — une cinquième entrée (`components/sis/import.tsx`) : l'import de
la rentrée, NOM, PRÉNOM, CLASSE, MAIL. CLASSE y est facultative.

**Classes** — une entrée **par classe** dans la barre latérale
(`ecranDeClasse`), neuf aujourd'hui ; chacune ouvre `Classes`
(`components/sis/classes.tsx`), une carte `Fiche` par élève : identité,
grille des DS par matière, absences. Carte entière pour la scolarité, bornée
pour le professeur (ni téléphone ni parents), bornée à ses classes (correctif
0.11).

**Droits en ligne** (`rbac_ecrans`, lus le 24 sept.) :

| écran | staff | superStaff | admin | tutor |
| --- | --- | --- | --- | --- |
| inscriptions | consulter | consulter, écrire | consulter, écrire | — |
| import | — | consulter, écrire | consulter, écrire | — |
| classes | consulter | consulter | consulter | consulter |

## 2. Inscriptions, en cartes

Les quatre écrans quittent le tableau et la fenêtre de `FormulairePersonne`
pour **la carte du chemin commun** — celle des imports (0.13, lot 7) : **les
champs s'éditent dans la carte**, pour toutes les personnes, la même au poste
et au téléphone.

- **pliée**, une ligne : nom et prénom, puis ce que la portée demande —
  classe et statut (Élèves), rang (Candidats), matières (Enseignants), titre
  (Administration) — et l'état du compte en pastille ;
- **dépliée** : les champs de la personne, éditables — ceux que la fenêtre
  porte aujourd'hui : identité, adresse secondaire, code d'inscription,
  classe, cursus, groupe, attributs ; pour un enseignant, ses affectations
  (matière et classes), en sous-liste ; puis les gestes Inviter et
  Synchroniser ;
- **en tête d'écran** : la recherche, **Ajouter** (une carte vide en tête de
  liste), **Importer**, **Enregistrer**, et la sélection pour l'invitation
  groupée.

**Enregistrer écrit toutes les cartes modifiées**, vérifiées ensemble, comme
à l'import et à la saisie des notes (0.13.1) : un seul geste, rien ne part à
la sortie d'un champ. Une carte en erreur reste à l'écran, marquée sur le
champ. L'adresse du centre d'une personne existante ne change pas (0.13,
§ 10).

**Qui** : `superStaff` seul édite et importe ; `staff` lit — champs figés,
aucun bouton d'écriture ; `tutor` n'a pas la section, elle est absente de sa
barre latérale. `admin` garde ses droits de toujours.

## 3. L'import dans chaque écran

| écran | déclaration | colonnes obligatoires |
| --- | --- | --- |
| Candidats | `IMPORT_CANDIDATS` (0.13) | NOM, PRÉNOM |
| Élèves | `IMPORT_ELEVES` — l'actuelle rentrée | NOM, PRÉNOM, **CLASSE** |

**Élèves** : sans colonne CLASSE, le fichier s'arrête à l'en-tête, comme pour
toute colonne obligatoire ; une cellule vide ou une classe inconnue est une
erreur de carte. Un élève s'inscrit ainsi sans passer par les candidats.
L'entrée **Import** de la barre latérale disparaît : son action vit dans
*Élèves*.

Les règles de 0.13 valent : cellule vide n'efface rien ; la classe ne se
change pas par import ; identification par code, adresse, puis nom et prénom.

## 4. Mes classes

**Un seul écran, dans *Scolarité*** : *Mes classes*. Les entrées par classe
quittent la barre latérale.

- **En tête** : les classes de la portée, en puces à cocher — une, plusieurs
  ou toutes — et la recherche par nom. La sélection se retient par
  navigateur.
- **Le corps** : une section par classe cochée, les cartes `Fiche` dedans,
  telles qu'aujourd'hui.
- **Qui voit quoi** : inchangé. Le professeur, ses classes seules, carte
  bornée, en lecture ; la scolarité, toutes les classes, carte entière.
  L'élève n'a pas l'écran.

*Élèves* et *Mes classes* portent les mêmes personnes, pas la même chose :
*Élèves* inscrit et corrige, avec les données confidentielles ; *Mes
classes* suit — notes, absences —, et s'ouvre aux professeurs.

Le permalien `/sis/classes/<id>` se résout sur *Mes classes*, cette classe
cochée.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — l'import des élèves | `IMPORT_ELEVES`, CLASSE obligatoire ; Importer dans *Élèves* ; l'entrée Import retirée |
| 2 — Inscriptions en cartes | les quatre écrans, champs éditables dans la carte, Enregistrer global ; le tableau et la fenêtre retirés |
| 3 — Mes classes | l'écran unique, puces de classes, sections ; les entrées par classe retirées ; le permalien |
| 4 — recette | poste et téléphone, sur chaque rôle |

## 6. Tranché

Le 24 sept., par Sadik : seul `superStaff` écrit dans *Inscriptions* ; le
staff lit ; le professeur ne voit pas la section. Les cartes à champs
éditables valent pour toutes les personnes.

L'import vit dans **Candidats** et **Élèves** ; Enseignants et
Administration, une dizaine de personnes chacun, se saisissent dans la carte.
