---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 7
chapitres:
  - Arithmétique dans l'ensemble des entiers relatifs
  - Polynômes et fractions rationnelles
---

Une suite $(u_n)_{n \in \mathbb{N}} \in \mathbb{Z}^{\mathbb{N}}$ est dite **pseudo-polynomiale** si
$$n - m \mid u_n - u_m, \qquad \forall n > m.$$

1. Soit $P \in \mathbb{Z}[X]$. Montrer que la suite $(P(n))_{n \in \mathbb{N}}$ est pseudo-polynomiale.
2. Montrer que la suite
   $$\left( \sum_{i=0}^{n} \frac{n^i}{i!} \right)_{n \in \mathbb{N}}$$
   est pseudo-polynomiale.
3. Donner un polynôme $P \in \mathbb{Q}[X] \setminus \mathbb{Z}[X]$ tel que $P(\mathbb{Z}) \subset \mathbb{Z}$ et tel que la suite $(P(n))_{n \in \mathbb{N}}$ ne soit pas pseudo-polynomiale.
4. Soit $P \in \mathbb{Q}[X]$ tel que $P(\mathbb{Z}) \subset \mathbb{Z}$. On suppose que la suite $(P(n))_{n \in \mathbb{N}}$ est pseudo-polynomiale. Montrer que $P \in \mathbb{Z}[X]$.

> [!temoignage]- 12/20
> En entrant dans la salle d'oral, je suis tombé sur un examinateur de mathématiques souriant, ce qui a immédiatement contribué à diminuer une partie du stress que je ressentais. Il m'a ensuite remis l'énoncé. La première question était très simple : il suffisait d'effectuer les calculs demandés pour obtenir rapidement le résultat. La deuxième question découlait directement de la première. La difficulté résidait dans l'identification du bon polynôme à utiliser. Il fallait d'abord remarquer que $e$ pouvait s'écrire sous la forme
> $$e = \sum_{k=0}^{+\infty} \frac{1}{k!},$$
> puis exploiter cette écriture en faisant apparaître le terme $\frac{n!}{k!}$.
>
> À partir de cette manipulation, on obtenait une expression de $u_n$, ce qui permettait ensuite de conjecturer le polynôme recherché. Malheureusement, l'examinateur était très bavard et donnait les indications presque immédiatement. Il ne me laissait pas vraiment le temps de chercher par moi-même. C'est finalement lui qui m'a orienté vers la construction du bon polynôme. La troisième question était également assez classique. J'ai cependant mis plus de temps que nécessaire à la résoudre, alors qu'il suffisait d'appliquer un théorème de comparaison. Ce manque de réactivité a peut-être donné une impression moins favorable à l'examinateur. Enfin, la quatrième question demandait essentiellement d'expliquer de manière rigoureuse une démarche heuristique : comment deviner le polynôme recherché avant même d'en avoir une démonstration complète. J'ai proposé plusieurs pistes intéressantes, notamment l'idée de rechercher un polynôme de degré deux, ce que l'examinateur a validé. J'ai également fait remarquer qu'il était possible d'éliminer le terme constant afin de simplifier la recherche. En réalité, le polynôme était assez simple à identifier : quelques essais avec des coefficients rationnels suffisaient, et le choix de $\frac{1}{2}$ conduisait rapidement à la bonne expression. Au final, cet oral m'a appris qu'il est essentiel de rester très attentif aux indications de l'examinateur. Certains professeurs donnent des indices extrêmement rapidement. Il faut savoir les saisir immédiatement et rebondir dessus sans attendre, car cela peut faire une réelle différence sur le déroulement de l'épreuve et, potentiellement, sur la note finale.
