# 0.04.11 — journal

## 17 nov. 2026

**Chemin écarté — `exceljs`.** Le plus téléchargé (28,7 M/semaine), mais sans
version stable depuis oct. 2023, 21,8 Mo et neuf dépendances (`archiver`,
`tmp`, `uuid`…) : déjà écarté pour la lecture en 0.13 pour son poids.

**Chemin écarté — `xlsx` (SheetJS).** Figé à 0.18.5 sur npm, ses correctifs
ne sont distribués que par le CDN de SheetJS (déjà écarté en 0.13) ; l'écriture
des styles est réservée à la version payante.

**Chemin écarté — `xlsx-js-style`.** Une branche de SheetJS ; dernière version
en mai 2022.

**Relevé — l'essai de `write-excel-file` attend l'accord.** L'écriture d'un
classeur d'essai hors du dépôt a été refusée par le garde d'exécution : le
paquet n'est pas encore adopté. La lecture statique du paquet est faite
(§ 2 du plan) ; l'essai est le lot 1, une fois la dépendance acceptée.

**Question → réponse (Sadik, 17 nov.) — la dépendance.** « Ok pour
write-excel-file. Tu peux l'installer et faire les tests avant son
intégration. » Posée : `write-excel-file` 4.1.1 ; le verrou ne gagne que
lui, `fflate` 0.8.3 reste partagé.

**Relevé — l'épreuve** (`lib/__tests__/write-excel-file.test.ts`). Un relevé
de 90 élèves écrit au serveur puis relu par `read-excel-file` : deux feuilles,
valeurs et nombres intacts ; en-tête fusionné (`A1:A2`, `B1:C1`), volets figés
(une colonne, deux lignes), format `0.00` au styles, feuille arabe de droite
à gauche.

**Contradiction — « MP* » ne peut pas nommer une feuille.** Excel interdit
`[]/\:*?` dans un nom de feuille, et la bibliothèque le refuse. L'export
nommera la feuille de MP* autrement (le colloscope du centre écrivait
« MPETOILE ») : à trancher au lot 2.

**Question → réponse (Sadik, 17 nov.) — le nom de la feuille de MP*.**
« MPETOILE. » `nomDeFeuille` l'écrit ainsi, ôte ce qu'Excel refuse, coupe à
31 signes et numérote les doublons.

**Relevé — le lot 2 éprouvé sur les notes du centre.** *Par matière*, MP :
24 feuilles, 49 Ko, 0,2 s ; *Par élève*, 7 classes : 37 Ko, 1,5 s — relus,
valeurs intactes. Essais déposés dans `~/releve/essais-export/` (hors dépôt).

**Relevé — le calcul de *Par matière* sorti de sa route.** L'onglet et
l'export lisent les grilles par `grillesDuReleve` (`releve-par-matiere.ts`) :
un seul calcul, pas deux chiffres.
