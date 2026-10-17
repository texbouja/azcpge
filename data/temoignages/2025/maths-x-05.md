---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 5
chapitres:
  - Polynômes et fractions rationnelles
  - Matrices
---

Soit $n\in\mathbb{N}$, soient $f,g\in\mathbb{C}[X]$ tels que $\deg f=n$, $\deg g\leq n$. On définit $B(f,g)=(b_{ij})\in\mathcal M_n(\mathbb{C})$ par : pour tout $\lambda,\mu\in\mathbb{C}$,

$$\frac{f(\lambda)g(\mu)-f(\mu)g(\lambda)}{\lambda-\mu} =\sum_{0\leq i,j\leq n} b_{ij}\lambda^{i-1}\mu^{j-1}.$$

1. Cas $f$ scindé simple. Montrer que $\dim(\ker B(f,g))={}$nombre de racines communes de $f$ et $g$.
2. Cas général. Montrer que $\dim(\ker B(f,g))\geq{}$nombre de racines communes comptées avec leur multiplicité (minimale entre $f$ et $g$).

> [!temoignage]- 11/20
> Ce qui m'a dérangé dans cet oral c'est que l'examinateur parlait beaucoup, il était impatient ; il donnait des indications à profusion et cela n'a fait qu'impacter négativement ma note. La pression était extrême parce que j'avais raté mon épreuve de physique et pire encore je me suis trompé de salle. L'examinateur donnait une indication dès que je donnais une piste qui ne semblait pas marcher, ce qui me déstabilisait davantage. J'écris $X_\lambda=(1,\lambda,\dots,\lambda^{n-1})\in\mathbb{C}^n$ et $X_\mu=(1,\mu,\dots,\mu^{n-1})\in\mathbb{C}^n$. On a la relation $\frac{f(\lambda)g(\mu)-f(\mu)g(\lambda)}{\lambda-\mu}={}^{\mathsf T}\!X_\lambda\,B(f,g)\,X_\mu$. L'examinateur me répond qu'on peut prendre dans la relation les $\lambda$ des racines de $f$ et $g$. J'écris alors pour tout $\lambda\in\mathbb{C}$ : $0={}^{\mathsf T}\!X_\lambda\,B(f,g)\,X_\mu$ avec $\mu$ racine commune de $f$ et $g$. Cela montre une inégalité mais pas l'égalité. L'examinateur me donne l'indication de prendre $M$ la matrice de Vandermonde des racines de $f$ et de calculer ${}^{\mathsf T}\!M\,B(f,g)\,M$. C'est une matrice diagonale dont les coefficients non nuls sont en nombre égal au nombre de racines communes.
