---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 9
chapitres:
  - Techniques fondamentales de calcul différentiel et intégral
  - Nombres réels et suites numériques
  - Suites et séries de fonctions, séries entières
---

**Exercice 1.** Soient $f, g : [0,1] \to [0,1]$ deux fonctions. On suppose que $g$ est monotone, surjective, et que
$$\forall x, y \in [0,1], \qquad |f(x) - f(y)| \leq |g(x) - g(y)|.$$

1. Montrer que $f$ est continue et qu'il existe $x_0 \in [0,1]$ tel que $f(x_0) = g(x_0)$.
2. Montrer que $I = \{ x \in [0,1] \mid f(x) = g(x) \}$ est un segment.

**Exercice 2.** On définit une suite de fonctions $(f_n)_{n \geq 1}$ sur $]0, \pi[$ par $f_1(x) = \sin x$ et, pour tout $n \geq 2$, $f_n(x) = \sin(f_{n-1}(x))$.

1. Montrer que la suite de fonctions $g_n(x) = \sqrt{n}\, f_n(x)$ converge simplement sur $]0, \pi[$.
2. Étudier la convergence de la série $\displaystyle \sum_{n \geq 1} f_n(x)^s$ sur $]0, \pi[$. Plus précisément, montrer que cette série converge si et seulement si $s > 2$.
3. A-t-on convergence uniforme sur $]0, \pi[$ ?

> [!temoignage]- 14/20
> Le premier exercice portait sur des fonctions définies sur un intervalle. Il s'agissait d'un exercice assez classique de première année, qui demandait surtout une bonne maîtrise du cours. Pour traiter la première question, j'ai choisi de la décomposer en plusieurs questions intermédiaires. Cette méthode m'a permis de structurer mon raisonnement et d'aboutir progressivement au résultat demandé. La deuxième question nécessitait davantage d'initiative. J'ai tenté un raisonnement par l'absurde qui pouvait sembler, au départ, un peu hasardeux, mais qui s'est finalement révélé fructueux. Là encore, l'examinateur ne m'a presque pas aidé. Même lorsque je restais bloqué pendant un moment, il demeurait silencieux et me laissait chercher seul. Il m'a ensuite proposé un deuxième exercice, également assez classique, portant sur la suite définie par $u_{n+1} = \sin(u_n)$.
>
> La résolution était assez directe. J'ai notamment utilisé une méthode consistant à étudier une expression de la forme $u_{n+1}^\alpha - u_n^\alpha$, où $\alpha$ était un paramètre à choisir convenablement. Les questions suivantes demandaient essentiellement de bien connaître le cours sur les suites et les séries de fonctions. Comme nous avions déjà obtenu un équivalent de $u_n$ dans la première partie de l'exercice, la suite du raisonnement était plus accessible. Pendant tout l'oral, l'examinateur n'a presque pas parlé et m'a laissé me débrouiller seul. J'avais l'impression d'avoir plutôt bien réussi l'épreuve. Toutefois, comme lors de mon premier oral, je pense que le manque d'échange avec l'examinateur a peut-être joué sur l'évaluation, car j'ai obtenu encore une fois 14/20.
