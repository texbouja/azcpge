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

**Réponse (Sadik, 18 oct.) — les PDF des corrigés.** Trois géométries par
sujet, compilées à part : impression, tablette, téléphone
(`<concours>/output/<sujet>_{print,tablet,phone}.pdf` du livret). Posés à
côté de chaque `Sujet.md` sous « Corrigé — impression / tablette /
téléphone », avec l'énoncé original ; chacun se lit et se télécharge.

**Contradiction — ce ne sont pas des corrigés.** Les PDF compilés portent
l'énoncé et les solutions. Sadik (18 oct.) : ni « Corrigé » ni « PDF »
dans leur nom, le format seul — « Impression », « Tablette »,
« Smartphone » — et l'icône d'un PDF sur le lien. Les douze fichiers sont
renommés dans Files (`poser-dans-files`, `renommer=`).

## 20 oct. 2026

**Contradiction — un devoir d'avant cpgekit.** L'extrait de Centrale MP
2012 Maths 2 (`devoirs/hankel`) est écrit dans l'ancien dialecte de
cpgedev : l'énoncé et le corrigé en deux fichiers (`{enonce}{cen20}`,
`{corrige}{cen20}`, des `\xsol` sans numéro), `\partie(…)` et
`\souspartie(…)`, et un `\xques\r` qui repart au lieu de reprendre — le
corrigé renvoie à « II.B.1 » pour la première question d'une
sous-partie. Le convertisseur apprend ce dialecte (lot 7) plutôt que la
source ne soit récrite : les devoirs de Sadik sont nombreux dans cette
forme.

**Contradiction — pas de PDF.** La machine n'a pas de TeX, et le dossier
n'a pas de `output/` : le sujet se pose avec son seul `Sujet.md`, ce que
le § 1 admet.

**Question — les corrections de la source.** La relecture a trouvé des
erreurs que la conversion aurait reproduites : en I.B.2, l'énoncé pose
x₀ = 0, le corrigé calcule avec x₀ = 1 (avec x₀ = 0, la suite est
n(−1)ⁿ et son polynôme minimal (X+1)²) ; en II.C.4, la formule finale a
un facteur 1/2 de trop (xₙ = 2^((n−1)/2) cos((n−1)π/4)) ; le Python de
II.C.1 lève `IndexError`. Corrigées dans une copie, avec une dizaine de
coquilles, avant conversion ; les originaux de Sadik ne sont pas
touchés. L'énoncé est-il à aligner sur x₀ = 1, comme fait, ou le corrigé
sur x₀ = 0 ?

**Chemin écarté — `\r` qui repartirait.** Les renvois du corrigé
(« II.B.1 ») avaient fait croire que l'ancien dialecte numérote à la
façon de Centrale et que `\xques\r` repart. Les PDF que Sadik a compilés
(20 oct.) disent l'inverse : `\r` reprend, comme dans cpgekit, et le kit
compose `1`, `1.A`, `1.7`, `1.5.1` — un seul problème, numéroté 1. Les
renvois en clair du corrigé suivent désormais ces numéros.

**Contradiction — les PDF et le Markdown.** Les trois PDF sont compilés
des sources d'origine : ils gardent x₀ = 0 en 1.2, le facteur 1/2 de
1.14 et le Python de 1.11 que le `Sujet.md` corrige.
