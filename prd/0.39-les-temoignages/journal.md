# Journal — 0.39

## 17 oct. 2026

**Relevé** (lot 1) : le texte sort du PDF (LaTeX, `pdfjs`) mais les
formules y perdent leur structure ; la retranscription se fait depuis
l'image des pages (`gs`, 130 dpi). Les 68 formules des six fichiers
passent par KaTeX sans erreur.

**Contradiction** (lot 1) : le plan donnait l'épreuve de chaque planche par
sa ligne « Épreuve ». Seize planches de maths la donnent « à préciser » ;
le concours vient alors de la partie du recueil (ULSR, L, SR, U, X), et
l'en-tête le garde (`precision: épreuve à préciser`). Trois planches
viennent de la session **2025** (« Maths ULSR 2025 », « Maths SR 2025 »…) :
leur en-tête dit `session: 2025`, le fichier reste dans le dossier de
2026, celui du recueil.

**Relevé** (lot 1) : des témoignages avaient perdu leurs intertitres dans
le PDF (« Première question Il m'a… ») ; ils sont rétablis en gras
(**Première question.**), le texte inchangé. Les notes s'écrivent toutes à
la virgule (10,3/20). L'adresse de l'auteur n'est pas reprise.

**Relevé** (lot 2) : 40 planches (ULSR 5, L 5, SR 6, U 1, X 22, ADS 1) et
l'avant-propos ; 33 témoignages, dont 4 réduits à une note (le recueil n'en
donne pas le déroulement) ; 10 planches sans témoignage. 739 formules
passent par KaTeX ; chaque chapitre d'en-tête est, mot pour mot, un titre
de partie des programmes de maths (MPSI, MP).

**Contradiction** (lot 2) : le recueil n'est pas uniforme, et la
retranscription tranche ainsi :
- une note posée dans le cadre de l'énoncé (SR 3, SR 4) est un témoignage
  réduit à sa note ;
- un gabarit resté dans le recueil (« Déroulement : Texte du déroulement
  ici. », L 4) n'est pas repris ;
- X 1, X 13, X 15, X 16 nomment l'épreuve (« Maths 1 », « Mathématiques
  II »…) : l'en-tête la garde (`precision`) ;
- X 16 porte une figure (le triangle des tangentes) : l'énoncé la décrit
  entièrement, elle n'est pas reprise ;
- U 1 porte une note des rédacteurs (« À vérifier : le signe devant
  b/x ») : reprise dans un encadré `warning` ;
- l'ADS n'a pas d'énoncé (« Les énoncés ne sont pas repris ici ») : la
  carte dit le sujet du document ;
- les formules écrites en texte dans les témoignages (« u —> q(u) =
  B(u,u) », « SO(E) ») passent en LaTeX ; un mot manquant (X 1, « le
  maximum des [S_k] ») et quelques fautes de frappe évidentes (« ma
  rappeler », « il fallait montré », « E(X_n c) ») sont corrigés.

## 17 oct. 2026 — le recueil 2025

**Relevé** : la source est la retranscription LaTeX que Sadik a remise
(`xens2025-tem.tex`) ; on n'en reprend que les énoncés (`plan`) et les
témoignages (`mini`), sans les corrigés (`\solution`). Du PDF original,
seul l'avant-propos de la page 2, sans son adresse. 45 planches, 44
témoignages, 724 formules sans erreur KaTeX.

**Contradiction** : la retranscription n'est pas le PDF original, et l'on
suit la retranscription :
- les témoignages y sont **abrégés** (U 2, U 3 : la moitié du texte
  original) ; certains énoncés aussi (X 1 perd son exercice 2 et son
  indication) ;
- cinq planches n'existent pas dans l'original, numéroté 1 à 40 (X 21, U 4,
  L 7, SR 3, ULSR 5) : « X 2025 — 1 », « — 2 », « Ulm 2025 », « SR 2025 »,
  « ULSR 2025 ». Elles prennent la suite de leur épreuve (X 22, X 23, U 5,
  SR 4, ULSR 6), et leurs notes, écrites sans « /20 », le reçoivent ;
- « SR sujet 15 » à « 19 » sont, dans l'original, les énoncés 36 à 40 de
  la partie **Maths ULSR** : l'en-tête dit ULSR 1 à 5 ;
- l'ADS de maths (original, § 9.2) n'est pas dans la retranscription ;
- U 5 (« Ulm 2025 ») porte deux fautes de la retranscription, reprises
  telles quelles : « Soient $n\geq$ et $d\geq 2$ » (l'entier manque) et
  $S=\{\pm e_1,\dots,\pm e_n\}$ (sans doute $e_d$).
