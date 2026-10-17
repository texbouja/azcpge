---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 12
chapitres:
  - Variables aléatoires discrètes
  - Arithmétique dans l'ensemble des entiers relatifs
  - Analyse asymptotique
---

Soient $1 \leq x \leq n$ deux entiers. On note
$$B_{x,n} = \left\{ p \in \mathcal{P} \;\middle|\; p \leq n^{1/10} \text{ et } p \mid x \right\},$$
où $\mathcal{P}$ désigne l'ensemble des nombres premiers. On considère une variable aléatoire $X_n$ de loi uniforme sur $[\![1, n]\!]$.

1. Montrer que
   $$\mathbb{E}\big(\operatorname{Card}(B_{X_n,n})\big) = \sum_{\substack{p \in \mathcal{P} \\ p \leq n^{1/10}}} \frac{1}{p} + O\left(n^{-9/10}\right).$$
2. Montrer que
   $$\operatorname{Var}\big(\operatorname{Card}(B_{X_n,n})\big) = \sum_{\substack{p \in \mathcal{P} \\ p \leq n^{1/10}}} \left( \frac{1}{p} - \frac{1}{p^2} \right) + O\left(n^{-8/10}\right).$$
3. Soit $(a_n)_{n \in \mathbb{N}}$ une suite telle que $a_n \xrightarrow[n \to +\infty]{} +\infty$. On pose $\mu(x) = \operatorname{Card}\{ p \in \mathcal{P} \mid p \mid x \}$. Montrer que
   $$\mathbb{P}\left( |\mu(X_n) - \ln(\ln n)| \geq a_n \sqrt{\ln(\ln n)} \right) \xrightarrow[n \to +\infty]{} 0.$$

On rappelle que
$$\sum_{\substack{p \in \mathcal{P} \\ p \leq n}} \frac{1}{p} = \ln(\ln n) + O(1).$$

> [!temoignage]- 13/20
> Cet oral s'est déroulé dans des conditions un peu différentes, avec une atmosphère plutôt détendue. J'étais le premier candidat de l'après-midi et je suis tombé sur un jury très sympathique. L'examinateur a fait le choix de me dicter l'exercice question par question, ce qui m'a aidé à ne pas me laisser submerger par la longueur de l'énoncé et à me concentrer sur chaque étape.
>
> Le sujet mêlait probabilités et arithmétique. On considérait $X_n$ une variable aléatoire suivant une loi uniforme sur $[\![1, n]\!]$. En notant $\mathcal{P}$ l'ensemble des nombres premiers, on définissait l'ensemble $B_{X_n,n} = \{ p \in \mathcal{P} \mid p \leq n^{1/10} \text{ et } p \mid X_n \}$. La première question demandait de montrer l'égalité suivante :
> $$\mathbb{E}\big(\operatorname{Card}(B_{X_n,n})\big) = \sum_{\substack{p \in \mathcal{P} \\ p \leq n^{1/10}}} \frac{1}{p} + O(n^{-9/10}).$$
> Au début, je me suis lancé en essayant d'utiliser la formule classique de l'espérance, mais je me suis très vite noyé dans des calculs interminables. Voyant que je m'engageais sur une voie trop compliquée, l'examinateur m'a suggéré d'exprimer le cardinal à l'aide d'une somme de fonctions indicatrices. J'ai donc écrit $\operatorname{Card}(B_{X_n,n}) = \sum \mathbb{1}_{p \mid X_n}$. À partir de là, par linéarité de l'espérance, le problème s'est considérablement simplifié. J'ai ensuite utilisé des majorations simples sur les parties entières pour faire apparaître proprement le reste en $O(n^{-9/10})$.
>
> **Question 2 : la variance.** Il fallait ensuite s'attaquer à la variance et montrer que :
> $$\mathbb{V}\big(\operatorname{Card}(B_{X_n,n})\big) = \sum_{\substack{p \in \mathcal{P} \\ p \leq n^{1/10}}} \left( \frac{1}{p} - \frac{1}{p^2} \right) + O(n^{-8/10}).$$
> Le principe était très similaire à celui de la première question, mais la mise en œuvre demandait beaucoup plus d'efforts calculatoires, notamment pour gérer les covariances entre les indicatrices de divisibilité par deux nombres premiers distincts. J'ai pris le temps de développer rigoureusement toutes les étapes et de bien poser mes hypothèses. L'effort a payé, car j'ai réussi à mener le calcul à son terme correctement.
>
> **Question 3 : une inégalité probabiliste.** Enfin, on posait $\omega(x) = \operatorname{Card}\{ p \in \mathcal{P} \mid p \mid x \}$. Soit $(a_n)_{n \in \mathbb{N}}$ une suite telle que $a_n \xrightarrow[n \to +\infty]{} +\infty$. Il fallait démontrer que :
> $$\mathbb{P}\left( |\omega(X_n) - \ln(\ln(n))| \geq a_n \sqrt{\ln(\ln(n))} \right) \xrightarrow[n \to +\infty]{} 0.$$
> L'énoncé rappelait d'ailleurs au passage que $\sum_{p \leq n} \frac{1}{p} = \ln(\ln(n)) + O(1)$. Cette dernière question était plus délicate et je n'ai pas immédiatement vu l'angle d'attaque. L'examinateur est alors intervenu pour me proposer de démontrer une inégalité intermédiaire (qui permettait de relier le résultat aux calculs précédents via l'inégalité de Bienaymé-Tchebychev). J'ai su réagir immédiatement à son indication et j'ai démontré l'inégalité demandée dans la foulée.
>
> **Bilan.** À la fin de l'épreuve, j'ai obtenu la note de 13. C'est un résultat qui me paraît très correct pour cet oral particulièrement calculatoire. Ma bonne réactivité sur la dernière question et la rigueur dont j'ai fait preuve pour venir à bout des calculs de la deuxième m'ont sans doute permis de faire bonne impression malgré mon petit faux départ sur la première question.
