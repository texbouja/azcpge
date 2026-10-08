# 0.32.1 — L'éditeur Markdown complet

Sadik, 8 oct. 2026 : enrichir l'éditeur Markdown de 0.32 des éléments
d'usage, par des greffons CodeMirror légers autant que possible ; et, si
le rendu le demande, renforcer son pipeline — **markdown-it**, que Sadik
emploie dans azprose, avec **KaTeX** (et non MathJax).

## Ce que le chantier livre

- **Une barre d'outils** : annuler, rétablir ; gras, italique, barré,
  code ; titres 1 à 3 ; listes à puces, numérotée, de tâches ; citation ;
  formule en ligne, formule centrée ; lien, inclusion d'un fichier du
  dossier, tableau, bloc de code, séparateur ; rechercher, remplacer.
  Raccourcis : Ctrl+B, Ctrl+I, Ctrl+K, Ctrl+M.
- **Le panneau CodeMirror en pleine hauteur**, le texte défilant dedans.
- **La coloration du Markdown, formules comprises** : `$…$`, `$$…$$` et
  leurs commandes `\frac` entrent dans la grammaire (`@lezer/markdown`) ;
  l'emphase ne se lit plus dans une formule. Les inclusions `![[…]]` et
  les commentaires ont leur teinte.
- **Rechercher / remplacer à la manière de VS Code** — `@codemirror/search`
  et un panneau à soi : casse, mot entier, expression régulière, « 3 sur
  12 », Ctrl+H pour remplacer.
- **Un mode *Présentation*** : la visionneuse coupe le texte en
  diapositives 16:9 au `---` seul sur sa ligne après une ligne vide — là
  même où, en mode normal, Markdown trace un filet.
- **Le rendu de la visionneuse passe à markdown-it + KaTeX**
  (`@vscode/markdown-it-katex`), nettoyé par DOMPurify ; les images du
  dossier s'y montrent.

La barre, la coloration et la recherche servent aussi l'éditeur de la
planche (Markdown).

## Ce qui ne change pas

Le PDF compose toujours par Typst (cmarker + mitex). Les greffons
d'azprose qui n'y ont pas d'équivalent (notes, `==surligné==`, cases à
cocher rendues, encadrés) ne sont pas posés : l'écran et le PDF se
contrediraient.

## Lots

| lot | |
| --- | --- |
| 1 | le rendu : markdown-it, KaTeX, DOMPurify, les images, les diapositives |
| 2 | CodeMirror : la barre, la coloration, rechercher / remplacer |
| 3 | l'écran : la pleine hauteur, le mode présentation |
