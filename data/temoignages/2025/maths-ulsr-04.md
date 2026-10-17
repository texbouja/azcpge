---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths ULSR
numero: 4
chapitres:
  - Équations différentielles linéaires
---

Soit $f\in\mathcal D^2([0,1])$ non nulle telle que $f''+af'+bf=0$, où $a,b\in\mathcal C^0(\mathbb{R})$.

1. Montrer que les zéros de $f$ sont isolés.
2. Soient $a,b:[0,1]\to\mathbb{R}$ telles que $a>b$. On considère $f,g:[0,1]\to\mathbb{R}$ non nulles solutions de $f''+af=0$, $g''+bg=0$. On suppose qu'il existe $t_0,t_1\in[0,1]$ tels que $g(t_0)=g(t_1)=0$. Montrer qu'il existe $t_2\in]t_0,t_1[$ tel que $f(t_2)=0$.
3. Soit $p:[0,1]\to\mathbb{R}$ strictement positive. Pour $\lambda\in\mathbb{R}$, soit $f_\lambda$ l'unique solution de $f_\lambda''+(p(t)+\lambda)f_\lambda=0$, $f_\lambda(0)=0$, $f_\lambda'(0)=1$. On note $N(\lambda)$ le nombre de zéros de $f_\lambda$ dans $[0,1]$.
   - Montrer que $N(\lambda)$ est strictement croissant en $\lambda$.
   - Calculer $\lim_{\lambda\to-\infty}N(\lambda)$ et $\lim_{\lambda\to+\infty}N(\lambda)$.
4. On pose $S=\{\lambda\in\mathbb{R}\mid f_\lambda(1)=0\}$. Montrer que $S=(\lambda_n)_{n\in\mathbb{N}}$, suite strictement croissante.

> [!temoignage]- 16/20
> C'était ma première épreuve orale en France, et je tombe directement sur un sujet d'équations différentielles. J'étais pourtant très confiant, bien préparé. La première question était extrêmement classique : un résultat qu'on voit généralement plusieurs fois en cours. En quelques minutes, j'avais rédigé une solution propre. La suite m'a semblé moins évidente : il s'agissait de comparer les solutions de deux équations différentielles « proches ». J'ai hésité avant d'introduire le Wronskien, mais j'ai expliqué au jury que cet outil pouvait nous aider. Cette prise d'initiative a été bien accueillie. Pour la suite, j'ai été bloqué un instant. J'ai commencé par un raisonnement qualitatif basé sur la forme de l'équation : j'ai tracé un schéma pour décrire l'allure de la solution, ce que le jury a apprécié. Pour la limite quand $\lambda\to+\infty$, le jury m'a suggéré de commencer par un cas particulier simple. J'ai alors pris $p$ constante, obtenant une expression explicite de $f_\lambda$. Pour la dernière partie, il ne restait qu'une dizaine de minutes.
