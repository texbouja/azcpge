---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 9
chapitres:
  - Variables aléatoires discrètes
  - Espaces vectoriels et applications linéaires
---

**Exercice 1.** Soit $(X_n)_{n\geq1}$ une suite de v.a. i.i.d. à valeurs dans $\mathbb{N}^*$. On pose $S_n=X_1+\dots+X_n$, $V_m=1/S_1+\dots+1/S_m$.

1. Montrer qu'avec une probabilité $1$, la suite $(V_m)$ converge dans $\mathbb{R}_+\cup\{+\infty\}$.
2. On suppose $X_1\in L^2$. Construire $(n_k)_{k\geq1}$ telle que $n_k\geq2n_{k-1}$ et $\mathbb{P}(S_{n_k}\geq2n_k\mathbb{E}(X_1))\leq2^{-k}$.
3. Montrer qu'avec probabilité $1$ on a : $\exists K>0,\;\forall k>K,\;S_{n_k}\leq2n_k\mathbb{E}(X_1)$.
4. Soit $\ell$ la limite de $V_n$. Montrer que $\mathbb{P}(\ell=+\infty)=1$.
5. Montrer que $\mathbb{V}(V_m)\leq\sum_{k=1}^m\mathbb{E}(1/S_k^2)$.

**Exercice 2.** Trouver toutes les $f\in\mathcal L(E)$ (endomorphismes d'un espace de dimension $10$) qui stabilisent tous les sous-espaces vectoriels de dimension $5$.

> [!temoignage]- 17/20
> *(Exercice 1 seulement)* Dès mon entrée, l'examinateur a commencé à me donner les données de l'exercice. J'ai tout de suite reconnu un problème de probabilités. Le terme « avec probabilité $1$ » était un peu flou sur le moment. Il m'a alors suggéré de l'écrire en français au tableau. Après une trentaine de secondes de réflexion, j'ai compris ce qu'il fallait montrer. Pour la deuxième question, j'ai pensé à utiliser une inégalité de concentration classique. La construction de la suite $(n_k)$ découle directement de cette inégalité. La troisième question était plus technique : j'ai reconnu qu'il fallait utiliser Borel–Cantelli. Pour la quatrième question, j'ai d'abord tenté une mauvaise piste, et l'examinateur m'a guidé en me suggérant d'examiner la somme de $1/S_n$ entre $n_k$ et $n_{k+1}$. J'avais encore du temps pour la dernière question mais je n'ai pas trouvé de démonstration complète.
