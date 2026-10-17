---
matiere: mathematiques
session: 2025
concours: ENS
epreuve: Maths L
numero: 1
chapitres:
  - Intégration
  - Suites et séries de fonctions, séries entières
---

Soit $f\in\mathcal C^0([1,2],\mathbb{R})$. On suppose qu'il existe $C>0$ telle que $\forall k\in\mathbb{N}$, $\bigl|\int_1^2 f(t)\,t^k\,\mathrm dt\bigr|\leq C$. Montrer que $f\equiv0$ sur $[1,2]$.

> [!temoignage]- 12/20
> L'examinateur me donne le problème sans aucune question et me demande ce que j'en pense. Je dis que la fonction serait nulle. J'avais déjà vu le problème avec $C=0$. Je me lance dans la démonstration avec l'approximation de Weierstrass. Ça marche uniquement dans ce cas particulier. On m'indique que pour le cas général j'aurais besoin d'une autre approximation. Je raisonne par l'absurde en supposant que la fonction est non nulle sur un intervalle $[a,b]$ mais je ne trouve pas l'approximation. L'examinateur me demande pourquoi on intègre de $1$ à $2$ et pas de $0$ à $1$. Il me donne alors une suite de fonctions qui tend vers l'indicatrice de mon intervalle. Je propose de la développer en série entière en $0$ et d'utiliser l'inégalité.
