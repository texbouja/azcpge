---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 6
chapitres:
  - Matrices
  - Structures algébriques usuelles
---

**Exercice 1.** Soit $n \geq 2$. Soient $a, b \in \mathbb{C}$ tels que $a \neq 0$ et $b^k \neq 1$, $\forall k \in [\![1, n]\!]$. Soient $A, B \in \mathcal{M}_n(\mathbb{C})$ telles que
$$BA = aI_n + bAB.$$
Montrer que $A$ et $B$ sont inversibles.

**Exercice 2.** Soit $A$ un anneau, et soit $D$ l'ensemble de ses éléments non inversibles. On suppose que $a^2 = 0$, $\forall a \in D$.

1. Montrer que $\forall a \in D,\ \forall x \in A$, $axa = 0$.
2. On suppose que $D$ est fini et que $|D| \geq 2$. Montrer qu'il existe $a \neq 0$ dans $D$ tel que $ab = ba$, $\forall b \in D$.

> [!temoignage]- 12,5/20
> Je suis passé en milieu de journée. Tout comme mon camarade, j'ai été interrogé par l'examinatrice russe dont plusieurs m'avaient parlé. Son accent et sa façon de communiquer ajoutaient en effet une petite difficulté de compréhension, mais j'ai essayé de rester le plus concentré possible.
>
> L'oral a débuté par un premier exercice d'algèbre linéaire. On considérait deux matrices $A, B \in \mathcal{M}_n(\mathbb{C})$ vérifiant l'équation $BA = aI_n + bAB$, avec $a \neq 0$ et $b^k \neq 1$ pour tout $k \in [\![1, n]\!]$. L'objectif était de montrer que $A$ et $B$ sont inversibles. Mon premier réflexe a été de sortir l'artillerie classique : j'ai essayé de passer par la trace, le déterminant, et de chercher des informations du côté du polynôme caractéristique. Cependant, je me suis vite rendu compte que cette piste ne menait pas à grand-chose. J'ai alors changé d'approche pour chercher une relation de récurrence entre $BA^k$ et $AB^k$. C'était la bonne stratégie : en développant cette récurrence et en exploitant judicieusement l'hypothèse $b^k \neq 1$, j'ai pu dérouler jusqu'à prouver l'inversibilité des deux matrices.
>
> Nous sommes ensuite passés au second exercice, d'algèbre générale cette fois. Soit $A$ un anneau et $D$ l'ensemble de ses éléments non inversibles. On supposait que pour tout $a \in D$, $a^2 = 0$. La première question demandait de montrer que pour tout $a \in D$ et $x \in A$, on a $axa = 0$. J'ai commencé par regarder les propriétés de stabilité de l'ensemble $D$, car je sentais qu'il fallait passer par là. Je me suis un peu enlisé, et c'est là que l'examinatrice est intervenue. Elle m'a d'abord conseillé d'étudier le cas où $x$ est inversible, ce qui s'est fait très rapidement. Ensuite, elle m'a demandé de traiter le cas où $x$ est non inversible, en m'indiquant de me ramener au premier cas. J'ai bloqué quelques instants avant d'avoir le déclic : si $x$ est non inversible, alors $x \in D$, et donc $x^2 = 0$. J'en ai déduit que $(e - x)(e + x) = e - x^2 = e$ (l'élément neutre), ce qui signifie que $e - x$ est inversible ! Cette astuce m'a permis de me ramener au premier point et de conclure la question.
>
> Malheureusement, tout cela m'avait pris beaucoup de temps. J'ai à peine eu le temps de lire et de commencer à chercher la deuxième question (montrer l'existence d'un élément non nul dans $D$ qui commute avec tout le reste de $D$) que l'examinatrice m'a annoncé que le temps était écoulé et m'a demandé de sortir. Finalement, j'ai obtenu la note de 12,5. C'est une note qui me semble correcte au vu du déroulement, même si j'espérais secrètement un peu mieux.
>
> Avec le recul, le conseil que je retiens de cet oral est double : d'abord, il ne faut pas s'entêter sur des automatismes (comme mes tentatives avec la trace au début) si l'on voit que le calcul n'aboutit pas rapidement. Ensuite, il est crucial de savoir saisir les perches tendues par l'examinateur. Sans son découpage en deux cas sur l'exercice des anneaux, je serais probablement resté bloqué beaucoup plus longtemps.
