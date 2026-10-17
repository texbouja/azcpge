---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 8
chapitres:
  - Intégration
  - Techniques fondamentales de calcul différentiel et intégral
  - Espaces préhilbertiens réels
  - Matrices
---

**Exercice 1.** Soit $f : [0,1] \to \,]0, +\infty[$ une fonction continue. On pose
$$T = \int_0^1 f(u)\, du \qquad \text{et} \qquad F(x) = \int_0^x f(u)\, du.$$

1. Montrer que $F$ est bijective et dérivable, puis donner l'expression de $(F^{-1})'$.
2. Montrer qu'il existe une unique fonction $g : [0,1] \to [0,1]$ telle que
   $$\int_0^x f(u)\, du = \int_{g(x)}^1 f(u)\, du, \qquad \forall x \in [0,1].$$
3. Montrer qu'il existe un unique $c \in [0,1]$ tel que
   $$\frac{g(x) - c}{x - c} \xrightarrow[x \to c]{} -1.$$

**Exercice 2.**

1. Soient
   $$A = \begin{pmatrix} 2 & 0 \\ 0 & 3 \end{pmatrix}, \qquad B = \begin{pmatrix} 1 & 0 \\ 0 & 5 \end{pmatrix}.$$
   Existe-t-il $P \in GL_2(\mathbb{Q})$ tel que $B = P^T A P$ ?
2. Soient
   $$A = \begin{pmatrix} 2 & 0 \\ 0 & 3 \end{pmatrix}, \qquad B = \begin{pmatrix} 1 & 0 \\ 0 & 6 \end{pmatrix}.$$
   Existe-t-il $P \in GL_2(\mathbb{Q})$ tel que $B = P^T A P$ ?

> [!temoignage]- 13/20
> L'exercice 1 était abordable, pas de grande difficulté, je réponds aux trois questions et l'examinateur est resté silencieux. Pour la première question du deuxième exercice, je propose une piste calculatoire, l'examinateur ne répond pas ensuite je pense à faire entrer le déterminant, l'examinateur valide l'idée et ça achève la première question. Pour la deuxième question, je propose pas mal d'idées, dès que je propose l'idée convenable, l'examinateur me fait bon signe et je poursuis ainsi la démarche, à un certain moment il me donne une indication et je finis la démonstration.
