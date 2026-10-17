---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: Maths 1
numero: 1
chapitres:
  - Compléments de calcul algébrique et de trigonométrie
  - Dénombrement
---

Soit $X = (x_1, \dots, x_n) \in \mathbb{R}^n$. Pour tout $k \in \{0, \dots, n\}$, on pose $\displaystyle S_k = \sum_{i=1}^{k} x_i$, avec la convention $S_0 = 0$.

On dit que $j \in \{1, \dots, n\}$ est un temps d'échelle pour $X$ lorsque
$$S_j > \max(S_0, S_1, \dots, S_{j-1}).$$

1. Donner une condition nécessaire et suffisante pour qu'il n'existe pas de temps d'échelle pour $X$.
2. On définit les permutations cycliques de $X$ :
   $$X^{(1)} = (x_2, x_3, \dots, x_n, x_1), \quad X^{(2)} = (x_3, x_4, \dots, x_n, x_1, x_2), \quad \dots, \quad X^{(n-1)} = (x_n, x_1, \dots, x_{n-1}).$$
   Pour $p \in \{1, \dots, n-1\}$, on pose $S_k^{(p)}$ la somme des $k$ premiers termes de $X^{(p)}$. Exprimer $S_k^{(p)}$ en fonction des $S_j$.
3. On suppose que $S_n > 0$. Montrer qu'il existe $j_0 \in \{1, \dots, n\}$ tel que $n$ soit un temps d'échelle pour $X^{(j_0)}$.
4. Toujours sous l'hypothèse $S_n > 0$, on suppose qu'il existe exactement $r$ indices $j$ qui soient des temps d'échelle pour $X$. Montrer qu'il existe exactement $r$ indices $j$ tels que $n$ soit un temps d'échelle pour $X^{(j)}$.

> [!temoignage]- 13/20
> C'était mon tout premier oral de la semaine, un lundi après-midi. J'étais hyper stressé parce que l'épreuve de maths 1 était l'une des épreuves que je redoutais le plus. L'examinateur m'avait l'air plutôt sympa, il a commencé à me dicter l'énoncé et j'avais l'impression que ça allait être de la proba. Je tiens à préciser qu'il était quelqu'un de très impatient, dans le sens où il intervenait dès qu'il voyait que je ne donnais pas de piste. J'ai alors compris, au fur et à mesure de l'oral, qu'il ne fallait pas que je me taise, ce qui me posait un peu problème puisque je n'arrivais pas à parler et à réfléchir en même temps. Les deux premières questions ne posaient pas de difficultés particulières, ce qui m'a permis d'évacuer le stress. Il m'a dicté la troisième question et il est intervenu à peine une minute après pour me demander de faire un schéma. J'ai donc tracé un repère et j'ai essayé de placer des points de façon aléatoire. Il m'a immédiatement demandé de travailler avec une courbe plutôt qu'avec des points, ce qui m'a perturbé puisque je n'arrivais pas à faire le rapprochement entre une courbe lisse et le concept de l'exercice. Il m'a alors demandé de viser un point particulier de cette courbe. J'ai essayé de voir si prendre l'indice où le maximum des $S_k$ est réalisé convenait. Après un petit calcul, j'ai remarqué qu'il fallait en fait prendre le premier indice pour lequel le maximum était réalisé. L'examinateur a validé cette réponse, encore une fois, ce qui m'a motivé encore plus. Il a ensuite dicté la quatrième question, qui demandait cette fois-ci un peu plus de réflexion. Mais, comme je l'avais précisé, je ne pouvais pas me permettre de me taire. Je parlais tout en manipulant des inégalités, et il est intervenu encore une fois pour me demander de revenir au schéma. Il a commencé à parler rapidement et je ne comprenais pas très bien ce qu'il était en train de m'expliquer, puisque je n'avais pas eu le temps de bien assimiler le concept. J'ai alors commis une erreur : j'ai décidé de ne pas suivre son raisonnement, que je n'avais pas très bien saisi, et de poursuivre mes calculs. Puis, j'ai ensuite effacé le schéma parce que je n'avais plus de place pour écrire. À la fin de l'oral, il m'a dit que le temps s'était écoulé et a ajouté que c'était dommage d'avoir effacé le schéma puisque c'était la clé de la résolution. Je suis sorti un peu déçu, puisque j'avais mal terminé mon oral. Mais je me suis dit que, globalement, ça restait plutôt acceptable.
