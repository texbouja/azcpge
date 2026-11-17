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
