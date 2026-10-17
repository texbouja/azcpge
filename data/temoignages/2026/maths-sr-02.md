---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths SR
numero: 2
chapitres:
  - Structures algébriques usuelles
  - Arithmétique dans l'ensemble des entiers relatifs
---

On note $\mathbb{H}$ l'ensemble des quaternions
$$z = a + bi + cj + dk, \qquad a, b, c, d \in \mathbb{R},$$
où $1, i, j, k$ vérifient $i^2 = j^2 = k^2 = ijk = -1$. On définit le conjugué de $z$ par $\overline{z} = a - bi - cj - dk$. On admet que, pour tous $z, w \in \mathbb{H}$, $\overline{zw} = \overline{w}\,\overline{z}$.

1. Montrer que tout quaternion non nul admet un inverse, et l'expliciter.
2. On pose $\mathbb{H}(\mathbb{Z}) = \mathbb{Z} + \mathbb{Z}i + \mathbb{Z}j + \mathbb{Z}k$, puis
   $$\delta = \frac{1 + i + j + k}{2}, \qquad \text{et} \qquad A = \mathbb{H}(\mathbb{Z}) + \mathbb{Z}\delta.$$
   Montrer que $A$ et $\mathbb{H}(\mathbb{Z})$ sont des sous-anneaux de $\mathbb{H}$.

**Question bonus.** Soit $n \in \mathbb{N}$. Montrer que $n$ est somme de quatre carrés si et seulement s'il existe $z \in A$ tel que $n = z\overline{z}$.

> [!temoignage]- 7/20
> C'était le premier oral que je passais. Le professeur était accueillant et souriant. Il m'a précisé que je pouvais réfléchir à l'exercice pendant cinq minutes avant de le présenter au tableau. L'exercice m'a paru facile, ou du moins je m'attendais à quelque chose de bien plus difficile pour un oral de l'ENS. Il était essentiellement calculatoire. Pour la première question, je me suis rapidement lancé dans les calculs sans trop réfléchir. Cela m'a protégé contre ce dont j'avais le plus peur : rester figé devant le tableau, incapable de trouver une piste valable de réflexion. Cependant, il fallait remarquer certains raccourcis permettant de gagner un temps précieux. Je me suis retrouvé avec des termes comme $ij$, $ik$, $kj$, qu'il fallait calculer. Le professeur ne m'a pas laissé trop traîner sur ces calculs et m'a incité à deviner ce que ces termes devaient donner. J'ai alors fait l'analogie avec le produit vectoriel, ce qui a semblé le satisfaire. Ensuite, pour trouver l'inverse sans résoudre les quatre équations que j'avais inutilement établies, j'ai finalement remarqué que, en posant $z = a + bi + cj + dk$, on avait
> $$z^{-1} = \frac{\overline{z}}{a^2 + b^2 + c^2 + d^2}.$$
> Arrivé à la deuxième question, également calculatoire, le professeur m'a demandé de rappeler ce qu'est un anneau. J'ai fait deux ou trois erreurs de calcul qui m'ont fait perdre du temps, mais j'ai finalement réussi à répondre à la question. Il ne restait que quelques minutes avant la fin de l'oral lorsque le professeur m'a donné la troisième question. Je n'ai pas réussi à proposer une démarche claire au jury, et je ne semblais pas bien comprendre ce qu'il me proposait de faire. Toujours souriant, le professeur m'a finalement raccompagné à la porte. J'avais une meilleure impression de mon passage avant de découvrir ma note.
