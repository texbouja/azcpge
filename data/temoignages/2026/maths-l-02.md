---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths L
numero: 2
chapitres:
  - Endomorphismes d'un espace euclidien
  - Espaces vectoriels et applications linéaires
---

Soit $E$ un espace vectoriel euclidien réel. Soit $b : E \times E \longrightarrow E$ une application bilinéaire telle que, pour tout $R \in SO(E)$,
$$b(Ru, Rv) = R\big(b(u,v)\big), \qquad \forall u, v \in E.$$

Que peut-on dire de $b$ ?

**Indication :** commencer par le cas $n = 2$, puis par le cas $n = 3$, puis traiter le cas général.

> [!temoignage]- 8/20
> C'était ma dernière épreuve de mathématiques à l'ENS. L'examinateur était accueillant. Il m'a expliqué dès le début qu'il me proposerait un exercice plus ou moins difficile, qui sera un support d'échange. L'essentiel n'est pas de le résoudre complètement ou parfaitement. Ce qui m'a (faussement ?) rassuré. J'ai réfléchi à la question pendant quelques minutes, et l'examinateur m'a proposé de commencer par le cas $n=2$. Ce que j'ai fait correctement mais assez maladroitement — le prof a dû, entre autres, me rappeler ce qu'était $SO(E)$ parce que j'hésitais. Il m'a ensuite demandé ce que je conjecturais pour $n=3$. J'ai stipulé que ça serait un produit vectoriel. Le prof m'a alors demandé de définir ce que c'est qu'un produit vectoriel. Incapable de me rappeler une définition que je connaissais, le prof m'a trouvé l'excuse que ce n'était pas au programme et on est passé au cas général. L'examinateur m'a indiqué d'utiliser l'application $u \mapsto q(u) = B(u,u)$. Il fallait montrer qu'elle était nulle. Une démarche claire m'est venue, mais que je n'ai peut-être pas su transmettre à l'examinateur, qui a commencé à me guider dans la rédaction (je crois que c'est ce qui explique ma note). L'idée est la suivante : vu que $q$ commute avec tous les éléments de $SO(E)$, on peut montrer que toute droite vectorielle est stable par $q$. Et ce vu qu'on peut trouver un opérateur $R$ de $SO(E)$ qui n'a que ce vecteur comme vecteur propre associé. Ensuite, pour tout vecteur $u$ on peut prendre un opérateur $R_u$ de $SO(E)$ tel que $R_u(u) = -u$. Et donc, $R_u(q(u)) = -q(u) = q(R_u(u)) = q(-u) = q(u)$. Donc $q$ est nulle. J'en ai directement déduit que $B$ est antisymétrique. Je n'ai pas eu le temps de continuer, j'ai conjecturé finalement que $B$ serait nulle. Après recul, je considère que l'échange avec l'examinateur était bon et constructif, même si la note finale ne l'a malheureusement pas reflété.

> [!temoignage]- 15/20
