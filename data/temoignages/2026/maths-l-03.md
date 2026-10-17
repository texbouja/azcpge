---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths L
numero: 3
chapitres:
  - Variables aléatoires discrètes
  - Suites et séries de fonctions, séries entières
---

Soit $M \in \mathbb{N}^*$, et soit $(p_m)_m$ une famille de distributions de probabilité. Pour tout $m$, soit $(X_\ell^{(m)})_{\ell \geq 1}$ une famille de variables aléatoires indépendantes, telle que chaque $X_\ell^{(m)}$ suive la loi $p_m$. On définit $Z_0 = 1$ et, pour tout $m \geq 1$,
$$Z_m = \sum_{\ell=1}^{Z_{m-1}} X_\ell^{(m)}.$$
On pose, pour tout $m$ et tout $t$,
$$g_m(t) = 1 - \mathbb{E}\left( (1-t)^{X_1^{(m)}} \right).$$
On note $S_m = \mathbb{P}(Z_m \neq 0)$.

1. Exprimer $S_m$ en fonction des fonctions $g_i$, $1 \leq i \leq m$.

**Indication :** trouver une relation de récurrence entre les fonctions génératrices de $Z_m$.

> [!temoignage]- 8/20
> C'était un oral de mathématiques exclusivement proposé pour l'ENS Ulm, que j'ai passé à l'ENS Ulm. À mon entrée dans la salle, l'examinateur m'a accueilli en souriant et m'a dit bonjour. Il était très enthousiaste, dynamique et interactif. Après avoir vérifié mon passeport, il m'a dicté l'énoncé.
>
> L'énoncé était assez long, avec beaucoup de définitions, de suites de variables aléatoires et de relations de récurrence. J'ai pris un peu de temps pour assimiler toutes les notations avant de commencer.
>
> La première question consistait à calculer une probabilité faisant intervenir $S_n$, et à l'exprimer en fonction des fonctions $g_i$. Je commence par passer au complémentaire de l'événement considéré, puis je relie $Z_n$ aux variables $X_\ell^{(n)}$. Je me retrouve alors à devoir calculer plusieurs espérances successivement.
>
> Je cherche une relation de récurrence pour les espérances et commence à développer cette piste. L'examinateur m'encourage alors : « Allez, c'est très bien, c'est bon, t'es dans la bonne piste. » Je poursuis malgré quelques erreurs de calcul qu'il me signale. Je les corrige et finis par obtenir l'expression de $S_n$ en fonction des $g_i$. La question était assez calculatoire, mais j'arrive à la terminer.
>
> Il me donne ensuite la deuxième question, qui consiste à encadrer $S_n$ par deux fonctions polynomiales de degré 2 et à déterminer les coefficients.
>
> Pour la première inégalité, je fais une étude de fonction en dérivant deux fois. En choisissant convenablement le coefficient du terme en $t^2$, j'arrive à montrer la positivité voulue et à obtenir l'inégalité.
>
> Pour la deuxième, le temps commence à manquer. L'examinateur me demande simplement de donner une idée ou une piste. Je propose une étude de concavité. Il me dit que c'est une bonne idée, mais qu'il y a une méthode encore meilleure. Le temps s'écoule avant que je puisse poursuivre.
>
> L'oral se termine ainsi. L'examinateur était resté souriant et encourageant tout au long de l'épreuve, avec beaucoup plus d'interactions que les jurys que j'avais eus à l'X.

> [!temoignage]- 15/20
