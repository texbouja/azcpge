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
