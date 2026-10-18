# Journal — 0.64

## 18 oct. 2026

**Contradiction — le kit du livret n'est pas celui du dépôt GitHub.** Le
livret a été compilé avec `~/texmf/tex/latex/cpgekit` de la machine de
Sadik ; ici, seul GitHub (`45242a7`, 20 juin 2026). Les commandes que les
sources emploient y sont toutes définies, souvent par les déclarateurs du
kit (`\XDeclareDelimiters`, `\XDeclareBigOperator`, les acronymes) ; une
divergence de comportement se verra à la conversion.

**Chemin écarté — la structure et les mathématiques en deux lots.** Le
plan les séparait ; la structure appelle la traduction des formules à
chaque `\<…\>`, et la traduction ne s'éprouve que sur un document entier :
un seul lot, le convertisseur.

**Contradiction — « zéro erreur KaTeX » n'est pas « fidèle ».** Les six
sources passaient sans erreur alors que `\fulldelim` ne dimensionnait
rien, qu'un `\xeqref` sans `\n` perdait son mot (« la relation (3) ») et
qu'une conclusion encadrée contenant `$$…$$` se rendait en gras cassé. La
relecture se fait sur captures d'écran (Playwright, bureau et téléphone),
contre le PDF du livret.

**Question — les PDF des corrigés.** Le livret sort en un seul PDF par
géométrie ; chaque sujet n'a de PDF propre que son énoncé original
(`raw2026/*-raw.pdf`) et une compilation de brouillon. Lesquels poser à
côté de chaque `Sujet.md` ?
