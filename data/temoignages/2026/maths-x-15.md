---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: Mathématiques 1
numero: 15
chapitres:
  - Arithmétique dans l'ensemble des entiers relatifs
  - Structures algébriques usuelles
  - Groupe symétrique et déterminants
---

1. Soit $(x_n)_{n \in \mathbb{N}} \in \{0, \dots, 9\}^{\mathbb{N}}$. On pose, pour tout $n \in \mathbb{N}$,
   $$a_n = \sum_{k=0}^{n} x_k 10^k.$$
   Calculer le nombre de suites $(x_n)_{n \in \mathbb{N}}$ telles que, pour tout $n$,
   $$a_n^2 \equiv a_n \pmod{10^n}.$$
2. Soit $m \in \mathbb{N}^*$. Soit $\sigma \in S(\mathbb{Z}/m\mathbb{Z})$ une permutation de $\mathbb{Z}/m\mathbb{Z}$ telle que $\sigma - \mathrm{id}$ soit bijective.
   a) Montrer que $m$ est impair.
   b) Donner un exemple d'une telle permutation $\sigma$ lorsque $m$ est impair.
   c) Que peut-on dire si, en plus, $\sigma + \mathrm{id}$ est bijective ?

> [!temoignage]- 14/20
> L'oral de Mathématiques 1 s'est déroulé un jeudi après-midi, vers 15 h 40, dans une salle qui avait été changée au dernier moment en raison de la canicule. L'examinateur m'a d'abord proposé un problème portant sur une suite de chiffres $x_n \in \{0, \dots, 9\}$ et sur les nombres $\displaystyle a_n = \sum_{k=0}^{n} x_k 10^k$.
>
> Au début, j'ai eu du mal à voir l'idée et je me suis lancé dans le développement de $a_n^2$, ce qui m'a rapidement mené dans une impasse. L'examinateur m'a alors orienté vers les petites valeurs de $n$. Cela m'a conduit à étudier l'équation $x^2 = x$ dans différents anneaux $\mathbb{Z}/p^n\mathbb{Z}$, où j'ai trouvé deux solutions. En considérant séparément $\mathbb{Z}/2^n\mathbb{Z}$ et $\mathbb{Z}/5^n\mathbb{Z}$, j'ai finalement pensé au théorème chinois des restes et obtenu les quatre solutions dans $\mathbb{Z}/10^n\mathbb{Z}$.
>
> Il ne restait alors plus qu'à conclure, mais je me suis paradoxalement bloqué sur cette dernière étape pourtant assez simple. L'examinateur m'a donc fait passer au second exercice. Celui-ci portait sur une permutation $\sigma$ de $\mathbb{Z}/m\mathbb{Z}$, avec la condition que $\sigma - \mathrm{id}$ soit bijective. Au cours de mes calculs, j'ai introduit sans m'en rendre compte une hypothèse supplémentaire, en supposant que $\sigma$ était également un morphisme du groupe additif $\mathbb{Z}/m\mathbb{Z}$. Cette hypothèse n'était pas présente dans l'énoncé et restreignait donc considérablement le problème. Elle m'a néanmoins permis d'avancer et de montrer que $m$ était impair. L'examinateur ne m'a pas fait remarquer cette hypothèse au cours de l'oral, peut-être parce qu'il ne l'a pas relevée, et j'ai ainsi poursuivi le raisonnement dans ce cadre. J'ai ensuite donné un exemple pour $m = 3$, puis l'examinateur m'a demandé ce qu'il se passait si $\sigma + \mathrm{id}$ était également bijective. Il ne me restait alors qu'environ deux minutes, pendant lesquelles je suis complètement resté bloqué. Je suis donc sorti de l'épreuve assez déçu, avec le sentiment d'avoir mal réussi. Pourtant, le résultat fut tout autre : j'ai obtenu 14/20. Cette note, que je n'aurais absolument pas imaginée en quittant la salle, était finalement une très bonne note et a contribué à mon admission à l'École polytechnique.
