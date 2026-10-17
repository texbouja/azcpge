---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths ULSR
numero: 1
chapitres:
  - Techniques fondamentales de calcul différentiel et intégral
  - Calcul différentiel et optimisation
---

Soit $f:\mathbb{R}\to\mathbb{R}\cup\{+\infty\}$, avec $f(x)<+\infty$ pour tout $x\in\mathbb{R}$. On définit $f^*(y)=\sup_{x\in\mathbb{R}}(xy-f(x))$.

1. Montrer que $f^*$ est convexe.
2. Si $f$ est convexe et $f\in\mathcal D^1(\mathbb{R})$, montrer que $f^{**}=f$.
3. Si $f$ est strictement convexe et $f\in\mathcal C^2$, montrer que $f^*$ est dérivable et que $y'=f(x)\iff y=(f^*)'(x)$.

> [!temoignage]- 13/20
> Examinateur silencieux. Je perds un peu de temps au début, le temps qu'il cherche un feutre pour le tableau. Au départ, j'étais déstabilisé par une définition assez étrange. La première question est facile : je la résous rapidement. Pour la deuxième question, j'ai immédiatement reconnu qu'il s'agissait d'établir une double inégalité. Après pas mal d'essais au tableau, j'ai tenté d'utiliser la convexité dans le sens $f^{**}\leq f$. Finalement, il me demande précisément de montrer $f^{**}\leq f$. Sans aucune indication, je finis par résoudre cette question. Il me propose la troisième question à cinq minutes de la fin. Je conjecture alors $f^{**}(y)=y f'(y)-f^*(f'(y))$, et l'oral s'achève là.
