---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 3
chapitres:
  - Réduction des endomorphismes et des matrices carrées
  - Espaces vectoriels et applications linéaires
---

Soit $A \in \mathcal{M}_n(\mathbb{C})$ une matrice diagonalisable. On définit le commutant de $A$ par
$$C(A) = \{ B \in \mathcal{M}_n(\mathbb{C}) \mid AB = BA \}.$$
On définit aussi
$$C(C(A)) = \{ D \in \mathcal{M}_n(\mathbb{C}) \mid \forall B \in C(A),\ DB = BD \}.$$

1. Montrer que $C(C(A)) = \mathbb{C}[A]$.
2. À quelle condition a-t-on $\mathbb{C}[A] = C(A)$ ?
3. Montrer que
   $$2n - \dim C(A) \leq \dim C(C(A)) \leq n \leq \dim C(A).$$
4. Si $A$ est nilpotente et $n = 2$, que peut-on dire ?
5. Si $A$ est nilpotente et $n = 3$, que peut-on dire ?

> [!temoignage]- 14/20
> Il s'agissait de ma première épreuve importante des oraux. J'ai essayé de paraître suffisamment confiant afin de ne pas laisser transparaître mon stress et de donner une bonne première impression à l'examinateur. L'examinateur m'a énoncé l'exercice, que j'ai recopié au tableau. Celui-ci portait sur le commutant d'une matrice diagonalisable. Pour la première question, après un court temps de réflexion, j'ai exposé les idées qui me semblaient pertinentes, notamment l'utilisation de la stabilité de certains sous-espaces et de la diagonalisabilité de la matrice afin de simplifier le problème. La question s'est ensuite résolue assez directement. L'examinateur est resté très silencieux pendant toute ma résolution. Il intervenait seulement, de temps en temps, pour m'indiquer qu'il n'était pas nécessaire de justifier certains passages. Il m'a ensuite posé une deuxième question. Sous l'effet du stress, j'ai cru que l'hypothèse de diagonalisabilité n'était plus valable et qu'il fallait revenir au cas général. Je suis donc resté un moment à réfléchir, car je savais que le cas général pouvait faire intervenir la décomposition de Frobenius. J'étais cependant hésitant à l'idée de l'introduire, de peur de donner l'impression de réciter une méthode apprise par cœur. L'examinateur m'a alors rappelé qu'il ne fallait pas oublier l'hypothèse de diagonalisabilité. Grâce à cette indication, j'ai compris que la question était simplement une continuation de la précédente et qu'il fallait utiliser la caractérisation du commutant déjà obtenue. La résolution est alors devenue assez directe. La troisième question demandait de démontrer une suite d'inégalités. J'ai avancé progressivement, en simplifiant les expressions. La première inégalité nécessitait de déterminer certaines dimensions, ce qui était relativement simple puisque les espaces concernés avaient déjà été identifiés dans les questions précédentes. En manipulant les expressions, j'ai finalement fait apparaître une identité remarquable qui permettait de conclure rapidement. Les dernières questions portaient sur plusieurs cas particuliers et demandaient un peu de calculs et de réflexion. À la fin de l'oral, j'étais satisfait de ma prestation, car l'examinateur m'avait très peu aidé et j'avais réussi à traiter presque toutes les questions. Je pensais donc obtenir une note supérieure à celle que j'ai finalement eue, à savoir 14/20. Avec du recul, je pense que j'aurais peut-être dû davantage essayer d'instaurer un échange avec l'examinateur. Résoudre l'exercice ne garantit pas nécessairement une très bonne note, tout comme rencontrer des difficultés ne conduit pas systématiquement à une mauvaise note. Il ne faut donc pas tirer de conclusions trop rapidement après une épreuve. Même lorsqu'un oral semble raté, les résultats peuvent être surprenants. Il est essentiel de rester concentré sur les épreuves suivantes et de ne pas se laisser affecter par ce qui s'est passé auparavant.
