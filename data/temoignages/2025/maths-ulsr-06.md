---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths ULSR
numero: 6
chapitres:
  - Polynômes et fractions rationnelles
  - Nombres réels et suites numériques
---

Soit $I$ un ensemble fini et $(P_i)_{i\in I}$ une famille de polynômes stable par dérivation. Soient $\operatorname{sign}$ la fonction signe (avec $\operatorname{sign}(0)=0$) et $\varepsilon:I\longrightarrow\{-1,0,1\}$.

On note $A_\varepsilon=\{t\in\mathbb{R}\mid \operatorname{sign}(P_i(t))=\varepsilon(i)\;\forall i\in I\}$.

Montrer que $A_\varepsilon$ est soit vide, soit un singleton, soit un intervalle ouvert.

> [!temoignage]- 12/20
> Je n'ai pas bien absorbé les notations et pour m'approprier l'exercice j'ai passé plus de dix minutes sur le cas évident de $\varepsilon$ constante valant $1$. Ensuite, l'examinatrice m'a demandé de chercher tous les $A_\varepsilon$ possibles pour les familles $X^n$, $nX^{n-1}$, …, $n!$, $0$ ; après avoir traité les cas $n=2$ et $n=3$, j'ai compris que c'est juste l'une des demi-droites d'origine $0$, l'ensemble vide ou bien le singleton $\{0\}$. L'examinatrice m'a dit qu'il me restait sept minutes et que je devais formuler la réponse, j'ai donc rédigé une récurrence en éliminant à chaque fois un polynôme de degré maximal avec un argument de monotonie (ou le théorème de Rolle).
