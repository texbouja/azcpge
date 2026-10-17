---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths L
numero: 6
chapitres:
  - Variables aléatoires discrètes
  - Nombres réels et suites numériques
---

Soit $(r_i)_{i\in\mathbb{N}}\in[0,1]^{\mathbb{N}}$. Soit

$$p_{i,j}= \begin{cases} r_i & \text{si } j=i-1,\\ 1-r_i & \text{si } j=i+1,\\ 0 & \text{sinon}. \end{cases}$$

$\forall i_0\in\mathbb{N}$, soit $(X_k^{i_0})_{k\in\mathbb{N}}$ une suite de v.a.d. telle que $X_0^{i_0}=i_0$ et $\mathbb{P}\bigl(\bigcap_{k=1}^m\{X_k^{i_0}=i_k\}\bigr)=\prod_{k=1}^m p_{i_{k-1},i_k}$. Soit $T_{ij}=\inf\{k\in\mathbb{N}\mid X_k^i=j\}$. Soit $b\in\mathbb{N}^*$ et $0\leq i\leq b$, on définit $\hat p_i=\mathbb{P}(T_{i0}<T_{ib})$.

1. Calculer $\hat p_i$ en fonction de $(\gamma_k)_{k\in\mathbb{N}}$ avec $\gamma_k=\prod_{j=1}^k\frac{1-r_j}{r_j}$.
2. Donner une CNS sur $(r_i)_{i\in\mathbb{N}}$ pour que $\mathbb{P}(T_{i0}<+\infty)=1$.

> [!temoignage]- 17/20
> J'ai pris un peu de temps pour comprendre l'énoncé et les notations en essayant de prendre des exemples, mais l'examinateur m'a demandé de me lancer dans le calcul de $\hat p_i$. J'ai trouvé une somme et j'ai commencé à lui expliquer que les termes non nuls sont ceux pour lesquels $i_1=i-1$ ou $i_1=i+1$. Il m'a proposé de trouver une relation de récurrence, ce que j'ai fait, puis j'ai calculé $\hat p_0$ et $\hat p_b$ pour obtenir $\hat p_i$ après deux télescopages. Pour la deuxième question, j'ai proposé de faire tendre $b$ vers $+\infty$, et le temps s'est écoulé.
