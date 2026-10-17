---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths ULSR
precision: épreuve à préciser
numero: 2
chapitres:
  - Analyse asymptotique
  - Suites et séries de fonctions, séries entières
---

On considère la fonction $f : x \longmapsto x\exp(x)$.

1. Montrer que $f$ est une bijection de classe $\mathcal{C}^\infty$ de $]-1, +\infty[$ vers son image. On note $W$ sa fonction réciproque. Montrer que $W$ est de classe $\mathcal{C}^\infty$.
2. Déterminer le développement limité à l'ordre 2 de $W$ au voisinage de $0$.
3. Déterminer une relation simple entre $W'$ et $W$.
4. On suppose que, au voisinage de $0$,
   $$W(t) = \sum_{n=0}^{+\infty} a_n t^n, \qquad \text{avec} \quad a_0 = 0 \quad \text{et} \quad a_1 = 1.$$
   Montrer que, pour tout $n \geq 2$,
   $$a_n = -\frac{n}{2(n-1)} \sum_{k=0}^{n} a_k a_{n-k}.$$
5. On admet l'identité suivante : pour tout $n \geq 0$,
   $$\sum_{k=0}^{n} \binom{n}{k} (x+k)^{k-1} (y-k)^{n-k} = \frac{(x+y)^n}{x}.$$
   Montrer que, pour tout $n \geq 1$,
   $$a_n = \frac{(-n)^{n-1}}{n!}.$$

> [!temoignage]- 10,3/20
> Exercice extrêmement facile. J'ai bloqué à la fin de la question 1 parce que j'avais oublié le théorème sur la régularité $\mathcal{C}^\infty$ d'une fonction réciproque, et l'examinateur ne m'a donné la réponse qu'après 10 ou 15 minutes pendant lesquelles il insistait sur le fait que c'était une question de cours, ce dont j'étais parfaitement conscient.
