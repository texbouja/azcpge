---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths L
numero: 5
chapitres:
  - Calcul différentiel et optimisation
  - Fonctions vectorielles
---

Soit $I$ un ensemble, et soit $(f_i)_{i \in I}$ une famille de fonctions de classe $C^1$ sur $\mathbb{R}_+$. On définit
$$g : \mathbb{R}_+ \to \mathbb{R}, \qquad g(t) = \max_{i \in I} f_i(t),$$
et on suppose que $g$ est continue. On suppose de plus que
$$\forall i \in I,\ \forall t \geq 0, \qquad g(t) = f_i(t) \Longrightarrow f_i'(t) \leq 1.$$
Montrer que $\forall t \geq 0$, $g(t) \leq g(0) + t$.

Soit $K$ un compact de $\mathbb{R}^d$, et soit $\varphi : \mathbb{R}_+ \times \mathbb{R}^d \to \mathbb{R}^d$ une application de classe $C^1$. On suppose que $\forall x \in \mathbb{R}^d$, $\varphi(0, x) = x$, et que, pour tout $t \geq 0$, l'application $x \longmapsto \varphi(t, x)$ est un difféomorphisme de classe $C^1$. On suppose également une condition du type
$$\left\langle \frac{\partial \varphi}{\partial t}(t, x), \varphi(t, x) \right\rangle \leq \frac{\|x\|}{2}$$
pour les points concernés. Montrer qu'il existe $R > 0$ tel que
$$\forall t \geq 0, \qquad \varphi(t, K) \subset B(0, R).$$
