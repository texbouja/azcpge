# Journal — 0.13, l'import

## 24 sept. 2026 — ouverture

**Contradiction — le nom du dossier.** Créé `prd/0.13-import-csv.md/` :
l'extension en fait un nom de fichier. Renommé `prd/0.13-import-csv/`
(non suivi, rien à reprendre dans git).

**Contradiction — « toutes les actions d'import ».** Le draft demande de les
migrer toutes ; il n'y en a qu'une : la rentrée (`components/sis/import.tsx`,
`app/api/sis/import/route.ts`, `lib/sis/import-csv.ts`), en colonnes par
position (`[nom, prénom, , classe, mail]`), sans grille, CSV seul. L'écran
Candidats cité par le draft n'a pas d'import (plan § 8.2).

**Chemin écarté — `xlsx` (SheetJS) depuis npm.** `npm view xlsx` : 0.18.5,
publiée hors maintenance sur le registre ; les versions corrigées ne sont
distribuées que par le CDN de SheetJS. `exceljs` : 21,8 Mo décompressés,
neuf dépendances. Retenu à mesurer : `read-excel-file` 9.3.10 (MIT,
2026-08-10), dépendances `fflate` (déjà au lock), `saxen`, `worker-f`,
`unzipper-esm` ; export `./browser`.
