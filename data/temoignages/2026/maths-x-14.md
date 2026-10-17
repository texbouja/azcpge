---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
numero: 14
chapitres:
  - Variables aléatoires discrètes
  - Nombres réels et suites numériques
---

Soient $\lambda, c \in \,]0, 1[$. On définit une suite de variables aléatoires $(X_n)_{n \in \mathbb{N}}$ par $X_0 = c$ et, pour tout $n \in \mathbb{N}$,
$$\mathbb{P}\big(X_{n+1} = \lambda + (1-\lambda)X_n \mid X_n\big) = X_n, \qquad \mathbb{P}\big(X_{n+1} = (1-\lambda)X_n \mid X_n\big) = 1 - X_n.$$

1. Montrer que $\forall n \in \mathbb{N}$, $X_n \in \,]0, 1[$.
2. Montrer que $\forall n \in \mathbb{N}$, $\mathbb{E}(X_n) = c$.
3. Pour tout $p > 1$, on définit la suite $(U_m^{(p)})_{m \in \mathbb{N}}$ par $U_m^{(p)} = \mathbb{E}(X_m^p)$. Montrer qu'il existe $\lambda_2 \in \mathbb{R}_+^*$ tel que
   $$\left| U_m^{(2)} - c \right| \leq e^{-\lambda_2 m}, \qquad \forall m \geq 0.$$
4. Montrer que, pour tout $\xi \in \,]0, 1[$ et pour tout $p > 2$,
   $$(1-\lambda)^{p-1}\big(1 + (p-1)\xi\big) \in \,]0, 1[.$$
5. Soit $p \in \mathbb{N}^*$. Montrer qu'il existe $M_p, \lambda_p \in \mathbb{R}_+^*$ tels que
   $$\left| U_m^{(p)} - c \right| \leq M_p \exp(-\lambda_p m), \qquad \forall m \geq 0.$$

> [!temoignage]- 16/20
> C'était mon premier oral de mathématiques à l'École polytechnique. J'étais le premier candidat de la deuxième demi-journée. Avant de passer, plusieurs de mes camarades m'avaient prévenu que j'allais être interrogé par une examinatrice russe dont le français était parfois difficile à comprendre. Trois d'entre eux étaient déjà passés avec elle et m'avaient confié qu'ils avaient eu du mal à suivre ses explications. En entrant dans la salle, l'examinatrice a commencé par dicter l'énoncé. Le sujet portait sur les probabilités. La première question m'a paru très simple, presque surprenante, puisqu'il s'agissait essentiellement de rappeler la définition d'une probabilité. En revanche, dès la deuxième question, j'ai compris que le problème faisait intervenir une notion qui dépassait le programme : l'espérance conditionnelle. En effet, la variable $X_{n+1}$ dépendait de $X_n$, ce qui amenait naturellement à considérer $\mathbb{E}(X_{n+1} \mid X_n)$. J'ai commencé par écrire cette quantité, mais j'avais quelques hésitations sur la formule permettant de revenir à l'espérance de $X_{n+1}$. Après avoir montré que $\mathbb{E}(X_{n+1} \mid X_n) = X_n$, l'examinatrice m'a rappelé le résultat permettant d'en déduire $\mathbb{E}(X_{n+1})$, ce qui m'a permis de poursuivre. La troisième question consistait à établir une inégalité. J'ai alors cherché une relation entre $\mathbb{E}(X_{n+1} - c)$ et $\mathbb{E}(X_n - c)$. Une fois cette relation obtenue, j'en ai immédiatement déduit l'inégalité demandée. Cependant, l'examinatrice n'a pas compris le raisonnement que j'avais suivi et m'a demandé d'exprimer explicitement $\mathbb{E}(X_n - c)$ en fonction des premiers termes. J'ai donc passé près de sept minutes à expliquer ma démarche, ce qui m'a fait perdre un temps précieux. Après cette discussion, j'ai pu terminer cette partie du problème en déterminant la constante demandée, qui s'exprimait finalement sous la forme d'une exponentielle. J'ai ensuite abordé la quatrième question, qui relevait essentiellement de l'analyse, puis la cinquième, beaucoup plus calculatoire. À ce moment-là, il ne me restait qu'une dizaine de minutes. Sachant que je n'aurais probablement pas le temps d'achever tous les calculs, j'ai préféré expliquer clairement la stratégie que j'aurais suivie : faire apparaître le terme obtenu à la question précédente, établir les liens avec les résultats déjà démontrés et détailler le raisonnement attendu. À la sortie de l'oral, je pensais obtenir une note comprise entre 13 et 14, notamment en raison du temps perdu au début. Finalement, j'ai obtenu 16, ce qui a été une très bonne surprise. En voyant les notes obtenues par mes camarades auprès de la même examinatrice, j'ai compris que c'était un excellent résultat. Avec le recul, je retiens un conseil essentiel pour ce type d'épreuve : il faut communiquer en permanence avec l'examinateur. Même lorsqu'on n'a pas le temps d'achever une question, il est important d'exposer sa démarche, de proposer des pistes de résolution et de montrer les liens avec les questions précédentes. L'examinateur évalue autant la qualité du raisonnement que l'aboutissement des calculs. Dans mon cas, c'est probablement cette façon d'expliquer mes idées, même incomplètes, qui m'a permis d'obtenir une aussi bonne note.
