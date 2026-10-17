---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 10
chapitres:
  - Endomorphismes d'un espace euclidien
---

Soit $A\in\mathcal S_n(\mathbb{R})$ et $f:\mathbb{R}\to\mathbb{R}$ une fonction. On pose $f(A)=P(A)$ avec $P\in\mathbb{R}[X]$ tel que $\forall\lambda\in\operatorname{Sp}(A),\;f(\lambda)=P(\lambda)$.

1. Montrer que $f(A)$ est bien défini.
2. Soit $I$ un intervalle de $\mathbb{R}$, $A,B\in\mathcal S_n(\mathbb{R})$ tels que $\operatorname{Sp}(A),\operatorname{Sp}(B)\subset I$. Montrer que $\forall\lambda\in[0,1],\;\operatorname{Sp}(\lambda A+(1-\lambda)B)\subset I$.
3. On définit dans $\mathcal S_n(\mathbb{R})$ une relation d'ordre : $A\leq B\iff B-A\in\mathcal S_n^+(\mathbb{R})$. On dit que $f:I\to\mathbb{R}$ est convexe sur $V\subset\mathcal S_n(\mathbb{R})$ si $\forall A,B\in V$, $\forall\lambda\in[0,1]$, $f(\lambda A+(1-\lambda)B)\leq\lambda f(A)+(1-\lambda)f(B)$. Montrer que la fonction inverse $x\mapsto x^{-1}$ est convexe sur $\mathcal S_n^{++}(\mathbb{R})$.
4. Si $f$ est convexe sur $\mathbb{R}$, soit $k\in\mathbb{N}$, $A_1,\dots,A_k\in\mathcal S_n(\mathbb{R})$. Supposons $\exists\lambda_1,\dots,\lambda_k\in[0,1]$, $\exists x\in\mathbb{R}$ tel que $\sum_{i=1}^k\lambda_iA_i=x I_n$. Montrer que $f\bigl(\sum_{i=1}^k\lambda_iA_i\bigr)\leq\sum_{i=1}^k\lambda_i f(A_i)$.
5. Est-ce que $f:x\mapsto x^2$ est convexe sur $\mathcal S_n(\mathbb{R})$ ?

> [!temoignage]- 17/20
> L'oral était très linéaire : il fallait aller vite et ne pas trop traîner. L'épreuve commence calmement par une vérification : je parle du théorème spectral et j'écris quelques lignes indicatives au tableau. Pour la seconde question, on me donne deux minutes de réflexion et on me demande « quels sont les intervalles faciles à traiter ? » Je réponds $\mathbb{R}_+$ et je résous la question. Pour la troisième question, je connaissais la méthode : je pose directement la racine carrée et, après quelques manipulations, j'arrive au résultat. La quatrième question marque le début des difficultés : je commence par réduire l'étude au cas $k=2$. L'examinateur me demande de tracer la courbe d'une fonction convexe et d'établir une analogie avec les matrices, ce qui lui plaît beaucoup. Pour la dernière question, j'essaie de trouver un contre-exemple mais la propriété est en fait correcte.
