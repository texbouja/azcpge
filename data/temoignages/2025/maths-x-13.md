---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 13
chapitres:
  - Réduction des endomorphismes et des matrices carrées
  - Matrices
---

Soit $n\geq1$, $H$ un sous-espace de $\mathcal M_n(\mathbb{C})$ tel que $\forall A,B\in H,\;AB\in H$. On définit $D=\{\Delta\in\mathcal L(H)\mid\forall A,B\in H,\;\Delta(AB)=\Delta(A)B+A\Delta(B)\}$.

1. Pour $C\in H$, on note $\Delta_C:A\mapsto AC-CA$. Montrer que $\Delta_C\in D$.
2. Calculer $e^{\Delta_C}$.
3. Soit $\Delta\in D$ quelconque. On note $G=e^\Delta$. Montrer que $G(AB)=G(A)G(B)$, $\forall A,B\in H$.
4. Soit $\lambda\in\mathbb{C}$, on note $C_\lambda$ l'espace caractéristique de $\delta$ associé à $\lambda$. Montrer que si $A\in C_\lambda$ et $B\in C_\mu$ alors $AB\in C_{\lambda+\mu}$.
5. Montrer la décomposition de Dunford (existence + unicité).

> [!temoignage]- 14/20
> *(Questions 1, 2 et 3)* C'était mon premier oral à l'X. Le jury a commencé par des questions assez simples : la première et la deuxième se sont bien passées. Mais pour la troisième, il m'a donné un énoncé faux, concernant des exponentielles de matrices (et non d'endomorphismes). J'ai essayé de définir une fonction et de la dériver pour montrer une quantité constante, mais j'ai vite été bloqué par des problèmes de commutativité. Après plusieurs échecs, j'ai fini par soupçonner que l'énoncé était faux. Le jury, impassible, regardait par la fenêtre. Deux minutes avant la fin, il m'a finalement confirmé que l'énoncé était faux, et j'ai alors donné rapidement la bonne réponse par un calcul simple. Je m'attendais à une note autour de $6$ ou $8$, donc $14$ a été une bonne surprise.
