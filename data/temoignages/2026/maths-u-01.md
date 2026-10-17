---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths U
numero: 1
chapitres:
  - Intégration sur un intervalle quelconque
  - Suites et séries de fonctions, séries entières
  - Équations différentielles linéaires
---

Étudier l'intégrale
$$\int_0^{+\infty} x^{t + \frac{1}{2}} \exp\left( -ax + \frac{b}{x} \right) dx, \qquad \text{avec } t \in \mathbb{R},\ a, b \geq 0.$$

> [!warning] À vérifier
> Le signe devant $\frac{b}{x}$. Si c'est bien $+\frac{b}{x}$, l'intégrale diverge au voisinage de $0$ dès que $b > 0$. L'énoncé est probablement plutôt
> $$\int_0^{+\infty} x^{t + \frac{1}{2}} \exp\left( -ax - \frac{b}{x} \right) dx.$$

> [!temoignage]- 13/20
> Je commence par effectuer une intégration par parties. En notant $I_k$ l'intégrale, j'obtiens une relation de récurrence reliant $I_{k+2}$, $I_{k+1}$ et $I_k$.
>
> Afin de déterminer une expression explicite de $I_k$, je décide alors d'introduire la série entière
> $$f(t) = \sum_{k=0}^{+\infty} I_k t^k.$$
> Sous réserve que son rayon de convergence soit strictement positif, la relation de récurrence se traduit en une équation différentielle vérifiée par $f$. Cependant, la résolution de cette équation différentielle s'avère peu aisée. C'est à ce moment-là que l'examinatrice intervient pour me demander d'expliquer ma démarche. Je m'intéresse ensuite aux symétries de l'intégrale, ce qu'elle valide. J'aboutis notamment à la relation
> $$I_k(a,b) = I_{-k-3}(b,a).$$
> J'essaie ensuite plusieurs changements de variable, mais sans parvenir à simplifier le problème. Elle me suggère alors de fixer $b = 1$. Je comprends alors qu'il faut considérer l'intégrale comme une fonction du paramètre $a$ et appliquer le théorème de dérivation sous le signe intégral. J'obtiens alors la relation $I_{k+1}(a) = -I_k'(a)$. On en déduit, par récurrence,
> $$I_k(a) = (-1)^k I_0^{(k)}(a).$$
> Il ne reste donc plus qu'à déterminer $I_0(a)$. Après quelques minutes de réflexion, je propose de revenir à la relation de récurrence obtenue au début de l'exercice et de la considérer pour $k = 0$. J'obtiens ainsi une équation différentielle du second ordre, à coefficients non constants, vérifiée par $I_0(a)$. J'étais convaincu qu'il était possible d'en poursuivre, voire d'en achever la résolution. L'examinatrice m'interrompt cependant et me demande pourquoi je m'étais intéressé à $I_0$ plutôt qu'à une autre valeur de $k$. Je propose alors de considérer $k = -1$. J'explique que le calcul de $I_{-1}(a,b)$ revient, grâce à la symétrie précédente, à celui de $I_{-2}(b,a)$, ce qui me semblait encore plus difficile et ne simplifiait donc pas le problème. C'est alors qu'elle me demande si je ne remarque pas une autre symétrie de l'intégrale qui permettrait justement d'effectuer ce calcul. Je réfléchis encore une à deux minutes, mais l'oral prend fin avant que je puisse aboutir.
