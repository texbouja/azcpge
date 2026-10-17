---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 23
chapitres:
  - Variables aléatoires discrètes
  - Intégration
---

Soit $X_n$ une variable aléatoire suivant une loi binomiale de paramètres $n$, $p$ ($n\geq 2$ et $p\in\,]0,1[$) et soit $k\in\{0,1,\dots,n\}$.

1. Montrer que $\mathbb{P}(X_n\leq k)=(n-k)\binom nk \int_0^1 t^k(1-t)^{n-1-k}\,\mathrm dt$.
2. On pose $f_{n,k}(t)=(n-k)\binom nk t^k(1-t)^{\,n-1-k}$. Calculer $\int_0^1 f_{n,k}(t)\,\mathrm dt$ et $\mu_{n,k}:=\int_0^1 t\,f_{n,k}(t)\,\mathrm dt$.
3. Étudier la monotonie de $f_{n,k}$ et déterminer son maximum sur $]0,1[$ ; on note $M_{n,k}$ le point où ce maximum est atteint.
4. Soit $m_{n,k}\in\,]0,1[$ tel que $\int_0^{m_{n,k}} f_{n,k}(t)\,\mathrm dt=\frac12$. On admet que $m_{n,k}$ est dans le segment d'extrémités $\nu_{n,k}$ et $M_{n,k}$ (à priori, on ne sait rien sur leur ordre, et tous les cas sont possibles).
5. Montrer que si $p=\dfrac kn$, alors :
   $$\mathbb{P}(X_n\leq np)<\frac12<\mathbb{P}(X_n\leq np-1).$$

> [!temoignage]- 13/20
> L'exercice était fort calculatoire et ne présentait aucune difficulté fondamentale, j'ai fait beaucoup d'erreurs de calcul lors de l'oral mais, dans la majorité des cas, je les ai corrigées en autonomie.
