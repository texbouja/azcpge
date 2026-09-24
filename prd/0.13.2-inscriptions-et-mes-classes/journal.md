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
