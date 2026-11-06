# Journal — 0.37.4

## 5 nov. 2026

**Contradiction** : `pdfjs-dist` 6.2.108 (bump `npm audit fix`, 25 août,
`c4c402fba`), compilation moderne : `Map.prototype.getOrInsertComputed`,
`Math.sumPrecise`, `RegExp.escape` appelés sans repli (page, worker,
`web/pdf_viewer.mjs`). Chrome Android 136 ne les a pas. La compilation
`legacy/` les fournit (core-js) ; le serveur l'employait déjà
(`lib/sis/pages-pdf.ts`). Le navigateur charge `legacy/build/pdf.mjs`,
`legacy/build/pdf.worker.min.mjs`, `legacy/web/pdf_viewer.mjs|css`.

**Chemin écarté** : l'iPhone du journal nginx (11:55, un 200, un 200
partiel, un 499) — fausse piste ; Sadik : le téléphone en échec est un
Android. L'en-tête « iPhone OS 18_7 … Version/27.0 » est un Safari 26+
(iOS fige `18_7` depuis Safari 26), qui a ces API.

**Chemin écarté** : installer WebKit pour Playwright afin de reproduire —
un binaire tiers ; Sadik : « Pas besoin ».

**Contradiction** : la liseuse disait « Introuvable » pour tout échec
(`charger()` rejeté, `getDocument` rejeté). Deux messages désormais
(`lms.lecture_interrompue` + *Réessayer* dans `LecturePdf` ;
`lms.affichage_impossible` dans `LiseusePdf`).
