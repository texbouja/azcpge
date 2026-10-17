---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 16
chapitres:
  - Structures algébriques usuelles
  - Arithmétique dans l'ensemble des entiers relatifs
---

Soit $D=\{\phi:\mathbb{Z}^{\mathbb{N}}\to\mathbb{Z}\text{ morphisme de groupe}\}$. $\forall a=(a_i)_{i\in\mathbb{N}}\in\mathbb{Z}^{\mathbb{N}}$ on note $\pi_i(a)=a_i$. Soit $e_i\in\mathbb{Z}^{\mathbb{N}}$ définie par $\pi_i(e_i)=1$ et $\forall j\neq i$, $\pi_j(e_i)=0$.

1. Soit $\phi\in D$ tel que $\forall n\in\mathbb{N},\;\phi(e_n)=0$. Montrer que $\phi=0$ (indication : montrer que $\forall x\in\mathbb{Z}$, $\forall n\in\mathbb{N}$, $\exists a,b\in\mathbb{Z}$ tels que $x=2^na+3^nb$).
2. Soit $\phi\in D$ et $(\lambda_n)_{n\in\mathbb{N}}\in\mathbb{Z}^{\mathbb{N}}$, on note $x_n=\phi(e_n)$. Supposons que $\forall n\in\mathbb{N}$, $\lambda_{n+1}\geq n+1+\sum_{i\leq n}|\lambda_i x_i|$ et $\forall i\in\mathbb{N}$, $\lambda_i\mid\lambda_{i+1}$. On note $\ell=\phi(\lambda)$. Montrer que $\ell=\sum_{i\leq|\ell|}\lambda_i x_i$.
3. Soit $\phi\in D$. Montrer que $\exists N\in\mathbb{N}$, $\phi=\sum_{i=0}^N\lambda_i\pi_i$.

> [!temoignage]- 15/20
> Mon premier oral « important » de l'X. Je me sens confiant. Je rentre dans la salle, l'examinateur commence par me définir plein de suites et d'ensembles, puis me donne la première question. Je prends un peu de temps de réflexion. Je commence à présenter mon intuition : j'écris que ce qu'on aimerait faire, c'est appliquer l'additivité du morphisme sur une somme infinie. L'examinateur intervient et dit que ce n'est pas possible. J'essaie d'oublier et de me concentrer, mais je bloque complètement. L'examinateur décide enfin de me donner l'indication. L'indication me surprend puisqu'elle n'a rien à voir apparemment avec l'exercice. Il me donne une deuxième indication, je la montre sans difficulté et je conclus tout de suite. Il me donne la deuxième question alors qu'il reste moins de dix minutes. Je commence, je m'inspire de la première question, je plonge dans des inégalités. Il me dit ensuite d'effacer, que le temps était écoulé. Je sors effondré, m'attendant au mieux à un $9$, mais je me retrouve finalement avec un $15$.
