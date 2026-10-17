---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths L
numero: 3
chapitres:
  - Variables aléatoires discrètes
  - Matrices
---

Soit $A=(a_{ij})_{1\leq i,j\leq n}$ tel que $\forall i,j,\;a_{ij}\in\{-1,1\}$. On considère $X=(x_i),Y=(y_i)\in\{-1,1\}^n$.

1. Montrer qu'il existe $c>0$ (indépendante de $n$) telle que : $\forall A\in\{-1,1\}^{n\times n}$, $\exists X,Y\in\{-1,1\}^n$, $\bigl|\operatorname{tr}(A\,(XY^{\mathsf T})^{\mathsf T})\bigr|\leq c\,n^{3/2}$.
2. Les suites $X,Y$ réalisant ce minimum sont-elles uniques ? Existe-t-il $K>0$ universelle telle que $\forall A\in\{-1,1\}^{n\times n}$, $\max_{x_i,y_i\in\{-1,1\}}\bigl|\sum_{i,j}a_{ij}x_i y_j\bigr|\leq K\,n^{3/2}$ ? Cette borne est-elle optimale ?

> [!temoignage]- 11/20
> L'épreuve était assez difficile. L'interrogateur m'a clairement fait comprendre qu'il n'interviendrait pas. Après plusieurs pistes erronées, j'ai fini par trouver une approche pertinente (un raisonnement probabiliste), ce qui m'a permis de résoudre la première question et d'avancer un peu sur la deuxième. Malheureusement, je n'ai pas eu le temps d'aller plus loin.
