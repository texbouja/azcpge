---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths L
numero: 4
chapitres:
  - Topologie des espaces vectoriels normés
  - Fonctions vectorielles
---

Soient $B=\{x\in\mathbb{R}^2\mid\|x\|\leq1\}$ et $S=\{x\in\mathbb{R}^2\mid\|x\|=1\}$. Soit $\Gamma=\{\gamma:[0,1]\to S\text{ continue}\mid\gamma(0)=\gamma(1)=1\}$.

1. Soit $\gamma\in\Gamma$. Montrer que $\exists\theta:[0,1]\to\mathbb{R}$ continue telle que $\forall t\in[0,1]$, $\gamma(t)=e^{2i\pi\theta(t)}$.
2. Soit $(\gamma_1,\gamma_2)\in\Gamma^2$. On dit que $\gamma_1$ et $\gamma_2$ sont homotopiques si $\exists h:[0,1]^2\to\mathbb{R}^2$ continue telle que : $\forall t\in[0,1]$, $h(t,\cdot)\in\Gamma$, $h(0,\cdot)=\gamma_1$, $h(1,\cdot)=\gamma_2$. Est-ce que $\gamma_1=1$ et $\gamma_2(t)=e^{2i\pi t}$ sont homotopiques ?
3. Existe-t-il $F:B\to S$ continue telle que $F(x)=x$ pour $x\in S$ ?
4. Soit $f:B\to B$ continue. Montrer que $f$ admet un point fixe.

> [!temoignage]- 19/20
> Le jury commence par rappeler que l'intérêt de l'oral est de communiquer, de s'exprimer et de montrer ses idées. La première question avait déjà été abordée en classe dans le cas $f\in\mathcal C^1$ (théorème de relèvement faible). J'ai proposé d'étudier ce cas simple puis de généraliser par approximation. Le jury m'a interrompu en disant que c'était une bonne réflexion mais m'a demandé de passer à la suite. La deuxième question m'a posé davantage de difficulté. J'ai affirmé que les deux objets étaient homotopiques, mais en tentant de le démontrer, j'ai compris que les deux chemins n'avaient pas le même nombre de tours. Le jury a apprécié cette réflexion. Il m'a ensuite proposé une troisième question, que j'ai rapidement résolue. Pour la quatrième, j'ai décrit quelques pistes possibles et le jury m'a présenté l'idée clef. En résumé, le jury était très bienveillant et cherchait surtout à savoir si l'on avait des idées pertinentes.
