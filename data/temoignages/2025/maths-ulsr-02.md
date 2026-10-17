---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths ULSR
numero: 2
chapitres:
  - Variables aléatoires discrètes
  - Probabilités
---

Soient $A,B$ deux probabilités sur $(E,\mathcal P(E))$. $d(A,B)=\max_{s\in E}|A(s)-B(s)|$.

1. Montrer que $d(A,B)=\frac12\sum_{x\in E}|A(x)-B(x)|$.
2. Soient $X\sim A$ et $Y\sim B$. Montrer que $\mathbb{P}(X\neq Y)\geq d(A,B)$.
3. Montrer qu'il existe un couplage $(X,Y)$ de $A$ et $B$ tel que $\mathbb{P}(X\neq Y)=d(A,B)$.

> [!temoignage]- 14/20
> L'oral se déroule dans un petit bureau sous la canicule et l'examinateur me demande si cela ne me dérange pas qu'il allume le ventilateur. Puis il me demande la définition d'une probabilité. Pour la première question, je considère l'ensemble des événements où $A(x)<B(x)$ et son complémentaire. Pour la deuxième question, je tente d'exprimer $\mathbb{P}(X\neq Y)$ en espérant utiliser la relation de la question précédente. L'examinateur me demande de schématiser ce que cela signifie en termes d'ensembles. Pour la dernière question, je reprends ma majoration et cherche la condition d'égalité. L'examinateur me demande plutôt de vérifier avec des lois usuelles. Pour des lois de Bernoulli, j'obtiens $p=1$ ou $0$, mais je n'ai plus assez de temps.
