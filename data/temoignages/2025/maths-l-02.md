---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths L
numero: 2
chapitres:
  - Variables aléatoires discrètes
---

Soit $d\in\mathbb{N}^*$. Soit $(X_i)_{i\in\mathbb{N}^*}$ des v.a. i.i.d. de $\mathbb{Z}^d$ telles que $\mathbb{P}(X_1=e_j)=\mathbb{P}(X_1=-e_j)=\frac1{2d}$, où $e_j$ est le $j$-ème vecteur de la base canonique, et $S_n=\sum_{i=1}^n X_i$. Soit $p_d=\mathbb{P}(\exists n\in\mathbb{N},\;S_n=0)$. On admet $p_3<1$. Montrer que $p_d\xrightarrow[d\to+\infty]{}0$.

> [!temoignage]- 11/20
> Je prends quelques minutes pour bien m'approprier l'exercice qui m'a paru vraiment difficile. En regardant le résultat admis, je pense tout d'abord à une récurrence, en essayant de trouver une relation entre $p_d$ et $p_{d+1}$. Après plusieurs essais et face à un examinateur toujours silencieux, je change d'approche. Toujours pour pouvoir utiliser $p_3$, je propose de regrouper les variables aléatoires trois par trois. L'examinateur intervient enfin en disant que c'est une bonne idée, mais qu'il faut créer ces variables aléatoires tout en restant dans le cadre de marches aléatoires. C'est vers les dernières minutes que je parviens à comprendre ce qu'il a voulu dire.
