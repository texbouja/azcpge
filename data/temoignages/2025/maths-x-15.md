---
matiere: mathematiques
session: 2025
concours: X
epreuve: Maths X
numero: 15
chapitres:
  - Structures algébriques usuelles
  - Matrices
  - Topologie des espaces vectoriels normés
---

Soit $d\in\mathbb{N}^*$, $E=\mathbb{C}^d$. Pour $A\in\mathcal M_d(\mathbb{C})$ on note $N(A)=\operatorname{tr}(AA^*)$. On suppose que $U_d$ est un sous-groupe de $\mathrm{GL}_d(\mathbb{C})$ vérifiant :

- Si $A,B\in U_d$ avec $N(I_d-A)<1/2$ et $N(I_d-B)<4$ et $C=ABA^{-1}B^{-1}$ vérifie $N(I_d-C)<4$ et $C$ commute avec $A$, alors $C=I_d$.
- Si $A,B\in U_d$ alors $N(I_d-ABA^{-1}B^{-1})\leq2\,N(I_d-A)\,N(I_d-B)$.
- Si $A\in U_d$ et $B\in\mathrm{GL}_d(\mathbb{C})$ alors $N(AB)=N(BA)=N(B)$.

1. Soit $G$ un sous-groupe fini de $U_d$. Soit $A,B\in G$ tels que $N(I_d-A)<1/2$ et $N(I_d-B)<4$. Montrer que $AB=BA$.
2. Soit $H$ le sous-groupe de $G$ engendré par les $A\in G$ tels que $N(I_d-A)<1/2$. Montrer que $H$ est abélien.
3. Pour $g\in E$ on définit $gH=\{gh\mid h\in H\}$. Montrer qu'il existe une constante $K_d$ indépendante de $G$ telle que $G=\bigcup_{\text{au plus }K_d} gH$.

> [!temoignage]- 10/20
> C'était un oral l'après-midi. L'énoncé était très long à réécrire au tableau. Pire encore, il comportait de nombreuses propriétés qu'il fallait profondément appréhender. J'ai commencé à réfléchir à la question 1 et je suis resté bloqué à la dernière étape. Après plusieurs tentatives, l'examinateur m'a enfin donné une indication en considérant un commutateur, idée qui est loin d'être évidente ! Aussitôt, j'ai résolu la question 1. De même pour la deuxième question, sauf qu'elle m'a pris beaucoup de temps. Ensuite, il m'a présenté la dernière question, qui avait l'air redoutable. Je lui ai donné quelques pistes de résolution, puis il m'a dit que le temps était écoulé.
