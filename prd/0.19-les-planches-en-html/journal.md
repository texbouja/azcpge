# 0.19 — Journal

## 2026-10-11

**Relevé.** Deux compositions Typst en SVG pour l'écran, et seulement
deux : `POST /api/lms/colles/planches/apercu` (`format: 'svg'`,
`sourceDeLaPlanche(…, continu)`), consommée par `lms-planche.tsx`
(`<img>`, recomposée 600 ms après la frappe) ; `GET
/api/lms/colles/planches/enonces` (`sourceDesEnonces`, page 130 mm), par
`lms-evaluation.tsx` (`EnonceZoomable`, crans 1–3, glisser à la souris).
Le reste de Typst est PDF : `apercu` en `format: 'pdf'`, `planches/groupe`,
les rapports. L'énoncé vu par l'élève est dans le rapport (PDF,
`rapports-eleve.ts`, `visibilite`) : hors champ.

**Relevé.** Le rendu HTML existe : `lib/lms/rendu-markdown.ts`
(`rendreMarkdown`, `rendreParBlocs` ; markdown-it, KaTeX en cache,
encadrés, DOMPurify, `sansSources`, `sansEntete`), `editeur.css`. Les
inclusions `![[nom]]` y rendent une image si `options.images` connaît le
nom ; une page de PDF (`#n`) ou un PDF ne rend qu'un repère « ▣ nom · p. n ».
Typst, lui, compose les pages de PDF (`piecesDuTexte` → `{ depot: { chemin,
pages, page } }`). `pdfjs-dist` 6 est au projet
(`components/files/pdf-mobile-viewer.tsx`, `lib/sis/pages-pdf.ts`).

**Relevé (base, 11 oct.).** `colles_planches` : 96 planches, 0 en `riche`,
0 avec `raw-typst`/`#set`/`#let`/`#import`, 0 avec `![[`, 0 avec un PDF
inclus — le passage ne change l'aspect d'aucune planche existante.

**Question** (§ 5 du plan). Réponse de Sadik, même jour : 1. « aucun zoom
ne serait plus nécessaire » — ni crans ni A−/A+ (la proposition d'une
taille de texte est écartée) ; 2. en-tête à l'écran : élève et programme.
