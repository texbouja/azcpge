# Les polices de la correction

`corriger.sh` passe ce dossier à Typst (`--font-path`), et lui seul : la
copie corrigée s'écrit en **Fontin**, ses formules en **Euler Math**, et
DejaVu Sans vient du système.

- **Euler Math** (`Euler-Math.otf`) est sous SIL Open Font License 1.1 ; la
  licence est portée par la police elle-même.
- **Fontin** est gratuite mais **ne se redistribue pas** (licence
  exljbris) : elle n'entre pas dans le dépôt. Chaque installation la
  télécharge chez son éditeur (Font Squirrel, *Fontin*) et pose ici
  `Fontin-Book.otf`, `Fontin-BookIt.otf` et `Fontin-Bold.otf` — **jamais
  `Fontin-BookSC.otf`**, qui porte le même nom de famille que Fontin-Book et
  met tout le texte en petites capitales.

Sans Fontin, `corriger.sh` refuse la copie : la police manque au PDF.
