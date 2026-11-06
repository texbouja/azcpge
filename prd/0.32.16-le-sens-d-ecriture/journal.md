# Journal — 0.32.16

## 6 nov. 2026

**Chemin écarté** : l'extension `TextDirection` de Tiptap 3.31
(`textDirection: 'auto'`). Elle pose `dir` en attribut de chaque nœud :
le JSON enregistré l'aurait porté partout — de la présentation dans le
contenu. Remplacée par des décorations ProseMirror
(`components/lms/editeur/sens-d-ecriture.ts`), rien dans le document.

**Chemin écarté** : `dir="auto"` partout. Deux défauts éprouvés en capture :
(1) il ne regarde pas dans un descendant qui porte son propre `dir` — une
citation dont le paragraphe l'avait restait LTR ; (2) il juge sur la
première lettre, formule comprise (le MathML de KaTeX porte `f`) — « $f$
دالة » partait LTR. Remplacé par `lib/sis/sens-du-texte.ts` (`sensDuTexte`,
formules `$…$` exclues ; `null` sans lettre) et un `dir` explicite
`rtl`/`ltr`, posé sur le bloc le plus extérieur seulement.

**Contradiction** : `markdown-it-obsidian-callouts` rend l'encadré depuis
ses `data-callout*` et perd les autres attributs du jeton `callout_open`.
Le sens va dans `meta.sens` et une règle de rendu enveloppante l'injecte
dans la première balise (`<div>` ou `<details>`).

**Contradiction** : le texte d'un bloc se lit sur les enfants `text` du
jeton `inline`, pas sur `content` — les noms de fichiers d'une ligne de
vignettes (`![[a.png]]`) donnaient `ltr`.

KaTeX ne fixe aucun sens : `.katex { direction: ltr; unicode-bidi: isolate }`
dans `app/globals.css` ; code et `pre` isolés de même dans `.md-rendu` et
`.ProseMirror`.
