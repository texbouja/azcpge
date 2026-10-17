---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 22
chapitres:
  - Structures algébriques usuelles
  - Intégration sur un intervalle quelconque
---

**Exercice 1.** Soient $G$ un groupe fini d'ordre $m\geq 1$ et $\phi$ un automorphisme de $G$ vérifiant :

- $(\forall g\in G)\;\phi(g)=g\;\Longrightarrow\;g=1$ ;
- $\phi^n=\mathrm{id}_G$, $n\geq 1$ ($n\neq m$ a priori).

1. Calculer le produit $g\phi(g)\cdots\phi^{n-1}(g)$ pour $g\in G$.
2. Pour $n=2$, montrer que $G$ est abélien.
3. Pour $n=3$, montrer que $g$ et $\phi(g)$ commutent pour tout $g\in G$.

**Exercice 2.** Soit $f:\mathbb{R}\longrightarrow\mathbb{R}$ une fonction de classe $\mathcal C^1$ telle que $\int_{\mathbb{R}} f(t)\,\mathrm dt=1$.

On suppose que $f'$ ne s'annule qu'une seule fois en un point $M\in\mathbb{R}$.

1. Montrer que $\bigl(\exists!\,m\in\mathbb{R}\bigr)\; \int_{-\infty}^m f(t)\,\mathrm dt=\frac12$.
2. Tracer le tableau de variations de $f$.
3. Soit $0<\alpha<f(M)$. Montrer que $\bigl(\exists!\,(x_1,x_2)\in\,]{-}\infty,M[\;\times\;]M,+\infty[\bigr)\;f(x_1)=f(x_2)=\alpha$.

> [!temoignage]- 14/20
> J'ai commencé par traiter le cas évident où $G$ est abélien (dans ce cas, il suffisait de calculer $\phi(x\phi(x)\cdots\phi^{\,n-1}(x))$). Ensuite, une dizaine de minutes de silence s'est établie suite à mon blocage ; l'examinateur m'a demandé de regarder le cas où $x=g^{-1}\phi(g)$ mais en calculant le produit j'ai fait beaucoup d'erreurs en confondant les puissances de $\phi(g)$ en tant qu'élément de $G$ et les composés $n$-èmes de $\phi$… Après avoir fini les calculs, je lui ai dit que je veux comprendre $\{g^{-1}\phi(g)\mid g\in G\}$ et plus précisément qu'il est égal à $G$ (sans raison intuitive a priori). J'ai de même commencé par traiter le cas abélien en remarquant que $g\mapsto g^{-1}\phi(g)$ est un morphisme injectif de groupes finis, donc surjectif. Pour le cas général, j'ai essayé de résoudre l'équation $x=g^{-1}\phi(g)$ d'inconnu $g\in G$ et de paramètre $x\in G$ mais je n'y suis pas parvenu. Après un temps de réflexion, j'ai remarqué que le groupe est fini donc l'application $g\mapsto g^{-1}\phi(g)$ allant de $G$ dans lui-même est surjective ssi elle est injective, et son injectivité est évidente. Le reste des questions ne présentait aucune difficulté particulière et ainsi je n'ai eu aucun échange intéressant avec l'examinateur en traitant celles-ci.
