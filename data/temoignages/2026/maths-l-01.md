---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths L
precision: épreuve à préciser
numero: 1
chapitres:
  - Topologie des espaces vectoriels normés
  - Espaces préhilbertiens réels
  - Séries numériques et vectorielles
---

Dans $\ell^2(\mathbb{N})$, on considère le produit scalaire $\displaystyle \langle u, v \rangle = \sum_{i=0}^{+\infty} u_i v_i$.

Soit $(a_{ij})_{i,j \in \mathbb{N}}$ une famille de réels telle que $\displaystyle \sum_{i,j \geq 0} |a_{ij}| < +\infty$. On définit l'application $T : \ell^2(\mathbb{N}) \longrightarrow \ell^2(\mathbb{N})$ par $u \longmapsto T(u)$, où, pour tout $k \in \mathbb{N}$,
$$T(u)_k = \sum_{i=0}^{+\infty} a_{ki} u_i.$$

1. Montrer que $T$ est bien définie et continue.
2. Soit $(u^{(m)})_{m \in \mathbb{N}}$ une suite d'éléments de $\ell^2(\mathbb{N})$ telle que $\forall m \in \mathbb{N}$, $\|u^{(m)}\| = 1$.
   Montrer qu'il existe une extractrice $\varphi : \mathbb{N} \longrightarrow \mathbb{N}$ et un élément $v \in \ell^2(\mathbb{N})$ tels que
   $$T\left(u^{(\varphi(m))}\right) \xrightarrow[m \to +\infty]{} T(v).$$
3. On pose
   $$\lambda(T) = \sup_{\substack{x \in \ell^2(\mathbb{N}) \\ \|x\| = 1}} \langle x, T(x) \rangle.$$
   On suppose que $\lambda(T) > 0$ et que $a_{ij} = a_{ji}$ pour tous $i, j \in \mathbb{N}$.
   Montrer que $\lambda(T)$ est atteint en un vecteur propre de $T$, c'est-à-dire qu'il existe $x \in \ell^2(\mathbb{N})$, $\|x\| = 1$, tel que $T(x) = \lambda(T)\,x$.

> [!temoignage]- 14/20
> J'ai passé cet oral à l'ENS Ulm. L'examinatrice était très souriante, bienveillante et encourageante. Elle me guidait lorsque je bloquais, sans jamais montrer d'agacement, ce qui a rendu l'oral particulièrement agréable.
>
> **Première question.** La première question portait notamment sur la bonne définition d'un objet mathématique. J'ai utilisé les inégalités de Cauchy-Schwarz pour montrer que l'expression était bien définie. Pour établir la continuité, l'examinatrice m'a demandé de montrer que la fonction était localement bornée. J'ai réussi à le faire, ce qui m'a permis de terminer correctement cette première partie.
>
> **Deuxième question.** Après un temps de réflexion, j'ai proposé d'utiliser un procédé d'extraction diagonale afin de construire une sous-suite adaptée. Il fallait notamment construire l'extractrice ; l'examinatrice m'a ensuite demandé de préciser la méthode. J'ai alors réutilisé une idée proche de celle employée dans la première question pour obtenir une majoration. Je me suis ramené au cas des sommes partielles et j'ai cherché à majorer le reste indépendamment, en utilisant notamment le fait que les coefficients considérés étaient de carré sommable. Cette majoration m'a permis de montrer la convergence en norme. L'oral s'est terminé à ce stade, avant que nous abordions la troisième question.
>
> **Impression générale.** J'ai trouvé l'exercice particulièrement intéressant et l'oral très agréable. L'examinatrice était très encourageante et la discussion mathématique était réellement constructive. À titre de comparaison, j'ai trouvé mes oraux de l'X beaucoup plus calculatoires, avec des exercices que j'ai personnellement trouvés moins intéressants et une ambiance moins agréable. À l'ENS, j'ai davantage eu l'impression d'avoir une véritable discussion mathématique avec l'examinateur.
>
> **Conseils.** Pour les oraux de l'ENS, et particulièrement en mathématiques, je conseille de bien maîtriser certains résultats et méthodes hors programme mais classiques, car ils peuvent être utilisés directement pendant l'épreuve. Dans cet oral, le procédé d'extraction diagonale était notamment une méthode importante à connaître, puisque j'ai dû l'utiliser pour construire l'extractrice et justifier la démarche. Conseil principal : ne pas se limiter au programme officiel et réviser les méthodes classiques de hors-programme susceptibles de tomber à l'oral. La capacité à retrouver rapidement une méthode connue peut faire gagner beaucoup de temps.
