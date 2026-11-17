# 0.04.11 — L'export des relevés

Sadik, 17 nov. 2026 : « Le chantier suivant : l'export Excel » — depuis
*Relevés de l'écrit* et *Relevés de colles* (0.04.10). « D'abord le choix des
dépendances : un projet actif et populaire qui s'intègre au mieux dans
notre base de code. »

## 1. Ce qui est déjà là

- **Lire** un classeur : `read-excel-file` 9.3.10 (0.13), chargé à la
  demande dans le navigateur, et `fflate` 0.8.3 pour l'état des feuilles
  (`lib/import/classeur.ts`). `jszip` sert ailleurs (courriels, extensions).
- **Écrire** un classeur : rien. Toutes les mentions de `.xlsx` du code
  sont des imports.

## 2. La dépendance proposée : `write-excel-file`

| | `write-excel-file` | `exceljs` | `xlsx` (SheetJS) |
| --- | --- | --- | --- |
| dernière version | 4.1.1, 8 juin 2026 | 4.4.0, oct. 2023 (préversion déc. 2024) | 0.18.5 sur npm, figée |
| cadence 2026 | 8 versions depuis avril | aucune | correctifs hors registre (CDN) |
| dépendances | `fflate` (déjà au lock) | 9 (`archiver`, `jszip`, `tmp`, `uuid`…) | 7 |
| taille | 1,8 Mo | 21,8 Mo | 7,5 Mo |
| téléchargements / semaine | 3,0 M | 28,7 M | 15,2 M |
| licence | MIT | MIT | Apache-2.0 |

**Retenue : `write-excel-file`.** Même auteur et même famille que
`read-excel-file`, déjà adopté en 0.13 ; une seule dépendance, `fflate`, déjà
présente ; écriture en Node (`write-excel-file/node`, vers un `Buffer`), ce qui
permet de produire le fichier **au serveur**, dans la portée des relevés,
comme les PDF des planches et des rapports. Ce qu'elle sait faire couvre le
relevé de la scolarité (`~/releve/notes_DS_T1.xlsx`) : plusieurs feuilles,
cellules fusionnées (`columnSpan`, `rowSpan` — « Maths (DS 1) » au-dessus de
*Total*, *Note /20*, *Rang*), volets figés (`stickyRowsCount`,
`stickyColumnsCount`), formats de nombre (`0.00`), largeurs de colonnes,
styles (gras, couleurs, bordures, alignement), mise en page de droite à
gauche (`rightToLeft`), formules.

**Aucun mouchard** (lu dans le paquet 4.1.1) : aucun appel réseau ; les
adresses présentes sont des espaces de noms XML et des liens en commentaire ;
il n'importe que `fflate` et des modules de Node.

## 3. Lots (à préciser après l'accord sur la dépendance)

1. La mesure : la dépendance posée, un classeur d'essai écrit puis relu par
   `read-excel-file` (fusions, volets, formats, feuille de droite à gauche).
2. L'export de *Relevés de l'écrit*.
3. L'export de *Relevés de colles*.
