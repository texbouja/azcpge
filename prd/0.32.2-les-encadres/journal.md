# 0.32.2 — journal

## 10 oct. 2026

**Relevé — azprose** : relu son dépôt public (docs/user/callouts.md, src/markdown/render.ts, src/stores/callout-settings.svelte.ts). Repris : la syntaxe, le greffon, les types et leur numérotation, le pliage. Changé : les types du centre vivent en base (règle du centre), pas dans le navigateur.

## 14 nov. 2026

**Contradiction — les encadrés mangent la largeur d'un téléphone** (Sadik,
capture d'une activité de renforcement : « les callouts gâchent beaucoup
d'espace latéral sur mobile »). Mesuré sur 412 px : en plein écran, la
visionneuse réservait 8vw de chaque côté, l'encadré 0,9em, la solution
imbriquée autant ; le texte n'avait que 316 px, une formule centrée se
coupait. Sous 40rem, la visionneuse garde 12 px, l'encadré 0,5em, l'encadré
imbriqué ne double plus son retrait : 370 px de texte. Rien ne change au
bureau.
