---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths SR
numero: 6
chapitres:
  - Dénombrement
  - Probabilités
  - Variables aléatoires discrètes
---

On considère un tableau $n \times n$. On choisit uniformément et aléatoirement des cases du tableau. On définit
$$H_n = \min \left\{ t \geq 1 \;\middle|\; \begin{array}{l} \text{après } t \text{ révélations, chaque ligne} \\ \text{et chaque colonne possède au moins une case révélée} \end{array} \right\}.$$

1. Montrer que, après $m$ révélations,
   $$\mathbb{P}(\text{la ligne } i \text{ n'a aucune case révélée}) = \frac{\binom{n^2 - n}{m}}{\binom{n^2}{m}}.$$
   En déduire que
   $$\mathbb{P}(\text{la ligne } i \text{ n'a aucune case révélée}) \leq \left( 1 - \frac{1}{n} \right)^m.$$
2. Montrer que, pour tout $\varepsilon > 0$,
   $$\mathbb{P}\big(H_n > \lfloor (1+\varepsilon)\, n \log n \rfloor\big) \xrightarrow[n \to +\infty]{} 0.$$
