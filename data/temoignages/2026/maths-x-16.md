---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: Mathématiques 2
numero: 16
chapitres:
  - Polynômes et fractions rationnelles
  - Intégration
  - Espaces préhilbertiens réels
---

Soit $P \in \mathbb{R}[X]$ un polynôme unitaire de degré $n$ tel que $P(-1) = P(1) = 0$ et $\forall x \in \,]-1, 1[$, $P(x) > 0$. On note
$$A = \int_{-1}^{1} P(x)\, dx.$$
On considère les tangentes au graphe de $P$ aux points d'abscisses $-1$ et $1$. Ces deux tangentes, avec le segment $[-1, 1]$ de l'axe des abscisses, forment un triangle. On note $T$ l'aire de ce triangle.

1. Calculer l'aire $T$ du triangle formé par les tangentes au graphe de $P$ en $-1$ et $1$, et par le segment $[-1, 1]$.
2. On suppose que $-1$ et $1$ sont des racines simples de $P$. On note $\lambda_1, \dots, \lambda_{n-2}$ les autres racines de $P$, distinctes de $-1$ et $1$, comptées avec leur multiplicité. Montrer que
   $$A \geq \frac{4}{3} \sqrt{\prod_{i=1}^{n-2} (\lambda_i^2 - 1)}.$$
3. Montrer que $A \geq \dfrac{2}{3} T$.
4. On suppose de plus que $P$ est concave sur $[-1, 1]$. Soit $R$ l'aire du rectangle dont un côté est le segment $[-1, 1]$ et dont le côté opposé passe par le maximum de $P$ sur $[-1, 1]$. Montrer que
   $$A \leq \frac{1}{2} \left( 1 + \frac{1}{\sqrt{3}} \right) R.$$

> [!temoignage]- 16/20
> Cet oral était mon troisième oral, après deux passages difficiles en chimie et en physique, pour lesquels j'avais finalement obtenu respectivement 6/20 et 8/20. Il représentait donc pour moi une occasion importante de me rattraper. L'épreuve s'est déroulée à 8 h 30. L'exercice portait sur un polynôme $P$ vérifiant $P(-1) = P(1) = 0$ et $P(x) > 0$ pour tout $x \in \,]-1, 1[$.
>
> L'examinateur m'a d'abord demandé de représenter le graphe de $P$, les tangentes en $-1$ et $1$, puis de calculer l'aire $T$ du triangle formé par ces tangentes et le segment $[-1, 1]$. J'ai réussi cette première partie en déterminant les équations des deux tangentes. Dans la deuxième question, il fallait montrer une inégalité faisant intervenir les autres racines $\lambda_i$ de $P$. J'ai remarqué que le produit $\prod_i (\lambda_i^2 - 1)$ pouvait être réécrit à l'aide de $P'(1)$ et $P'(-1)$. L'examinateur m'a dit que cette remarque était pertinente, mais qu'elle serait surtout utile pour la question suivante. Il m'a alors demandé de considérer
> $$A = \int_{-1}^{1} P(x)\, dx = \int_{-1}^{1} P(-x)\, dx.$$
> J'ai immédiatement identifié l'utilisation de l'inégalité de Cauchy–Schwarz, qui permettait d'obtenir le résultat demandé. La troisième question consistait alors à montrer $A \geq \frac{2}{3} T$.
>
> Grâce à la factorisation obtenue précédemment et à la remarque sur $P'(1)$ et $P'(-1)$, cette question s'est résolue assez rapidement par un calcul élémentaire. La quatrième question portait sur l'intersection du triangle $T$ avec un rectangle $R$, formant un trapèze dont il fallait calculer l'aire. J'ai alors rencontré davantage de difficultés et j'ai galéré sur cette question jusqu'à la fin de l'épreuve. Je suis sorti de l'oral avec l'impression de l'avoir mal réussi, notamment après mes deux premiers oraux. Malgré cela, j'ai réussi à rester concentré pour les épreuves suivantes. Finalement, j'ai obtenu une très bonne note de 16/20, bien meilleure que ce que je pensais en sortant de la salle.
