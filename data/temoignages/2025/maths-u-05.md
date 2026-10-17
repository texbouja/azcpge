---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths U
numero: 5
chapitres:
  - Variables aléatoires discrètes
  - Structures algébriques usuelles
---

Soient $n\geq$ et $d\geq 2$ deux entiers. On note $G=(\mathbb{Z}/n\mathbb{Z})^d$ et $S=\{\pm e_1,\dots,\pm e_n\}$ avec $e_{i}$ est le vecteur dont toutes les composantes sont nulles sauf la $i$-ième qui vaut $1$.

Soit $X$ une variable aléatoire uniformément distribuée dans $G$ et $f:G\longrightarrow \mathbb{R}$ une fonction. Montrer que

$$\mathbb{E}(|f(X)-\mathbb{E}(f(X))|)\leq \frac{nd}2 \max_{s\in S}\mathbb{E}(|f(x)-f(X+s)|)$$

> [!temoignage]- 13/20
> L'examinateur m'a donné l'exercice dans une feuille et a sorti pendant un dizaine de minutes, ce temps m'a suffit déjà pour absorber les notations et pour suivre une piste fastudieuse et calculatoire dans laquelle j'ai introduit des événements qui conditionneront l'espérance selon que f (X) est assez proche de $\mathbb{E}(f (X))$ (c'est à dire leur différence est un élément de S) ou non, mais du début j'ai compris que ce n'ai pas la meilleure méthode.
>
> L'examinateur était silencieux (ne donnant aucune indication) mais très attentif, je lui ai dit que je veux simplifier les deux termes de gauche et droite sans utiliser aucune inégalité triangulaire (gros calculs, avec beaucoup d'erreurs grossières de type $\operatorname{card}(G) = nd$ au lieu de $nd$ ). Là, j'ai fait apparaître une symétrie dans le terme de gauche et je lui ai dit que je dois utiliser l'inégalité triangulaire de la manière la plus fine possible (j'ai pu exhiber un cas d'égalité mais je n'y rappelle pas, donc il faut être prudent avec les inégalités).
>
> J'ai ensuite utilisé l'inégalité triangulaire de plusieurs manières sans pouvoir faire apparaître le terme de droite, je lui ai dit donc que je dois comprendre le $\frac{{nd}}2$ , et pourquoi $\mathbb{Z}/n\mathbb{Z}$ au lieu de $\{0,1,\ldots, n - 1\}$ et il m'a dit que c'est une bonne idée. Après un temps de réflexion j'ai compris que la distance maximale entre deux points de ($\{0, 1,\ldots, n-1\})^d$ est $nd$ (voir ce dernier comme un (hyper)parallélogramme) et dans ce cas, $G$ n'est que cette figure en y joignant les bords extrémaux (dans $Z/nZ$, $n=0$) et ainsi, la distance maximale entre deux éléments de $G$ est $nd$. Ceci étant géométriquement, je l'ai prouvé rigoureusement et le temps s'est écoulé avant de conclure (mais c'était l'idée).
