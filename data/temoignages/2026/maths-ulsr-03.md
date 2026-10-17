---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths ULSR
numero: 3
chapitres:
  - Topologie des espaces vectoriels normés
  - Séries numériques et vectorielles
---

On note
$$\ell^1(\mathbb{R}) = \left\{ (u_m)_{m \in \mathbb{N}} \in \mathbb{R}^{\mathbb{N}} \;\middle|\; \sum_{m=0}^{+\infty} |u_m| < +\infty \right\}$$
muni de la norme $\displaystyle \|u\|_1 = \sum_{m=0}^{+\infty} |u_m|$.

1. Montrer que $B(0,1)$ n'est pas compacte dans $(\ell^1(\mathbb{R}), \|\cdot\|_1)$.
2. Montrer que si $A \subset \ell^1(\mathbb{R})$ est compacte, alors $A$ est équisommable, c'est-à-dire :
   $$\forall \varepsilon > 0,\ \exists N \in \mathbb{N},\ \forall u \in A, \qquad \sum_{k=N+1}^{+\infty} |u_k| < \varepsilon.$$
3. Soit $(u^{(n)})_{n \in \mathbb{N}}$ une suite équisommable. On suppose que, pour tout $k \in \mathbb{N}$, $u_k^{(n)} \xrightarrow[n \to +\infty]{} v_k$.
   Montrer que $v \in \ell^1(\mathbb{R})$ et que $\|u^{(n)} - v\|_1 \xrightarrow[n \to +\infty]{} 0$.
4. Trouver une condition nécessaire et suffisante pour que $A \subset \ell^1(\mathbb{R})$ soit compacte.

> [!temoignage]- 14/20
> J'ai passé cet oral à l'ENS Ulm. L'examinateur était souriant et bienveillant, ce qui m'a immédiatement mis en confiance.
>
> **Première question.** Il m'a d'abord demandé de donner la définition d'un compact, à laquelle j'ai répondu rapidement. Il m'a ensuite demandé de montrer que la boule unité n'est pas compacte. Après quelques minutes de réflexion, j'ai introduit une suite adaptée et montré qu'elle ne possédait aucune valeur d'adhérence. J'en ai déduit que la boule unité n'était pas compacte.
>
> **Deuxième question.** La deuxième question était un peu plus astucieuse. J'ai construit une suite de proche en proche, en utilisant à chaque étape le reste de la série. Cela m'a permis d'obtenir un algorithme de construction de la suite, démarche que l'examinateur a validée.
>
> **Troisième question.** Je me suis légèrement bloqué au début. L'examinateur m'a alors orienté vers l'étude des sommes partielles. En suivant cette indication, j'ai réussi à obtenir une majoration indépendante de l'indice $n$, ce qui m'a permis de démontrer la convergence demandée et de conclure cette partie. L'oral s'est terminé sur cette troisième question ; je n'ai pas eu le temps d'aborder la quatrième.
>
> **Résultat.** Avec cette prestation, j'ai obtenu 14/20.

> [!temoignage]- 13,6/20
> La colle était sur les suites et les espaces vectoriels normés. L'examinateur était sympa, souriant. Il y avait un peu de stress au début et donc je prends du temps pour les deux premières questions, je me rends compte après que c'était pas vraiment des questions difficiles, ensuite je réponds à la troisième question après une indication de la part de l'examinateur, et vu qu'il ne reste plus de temps, on termine avec une question à laquelle je réponds oralement.
