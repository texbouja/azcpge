---
matiere: mathematiques
session: 2026
concours: X
epreuve: Maths X
precision: épreuve à préciser
numero: 10
chapitres:
  - Matrices
  - Techniques fondamentales de calcul différentiel et intégral
  - Polynômes et fractions rationnelles
---

**Exercice 1.** Soient $A, B \in \mathcal{M}_n(\mathbb{C})$ telles que $A^2 + B^2 = 2AB$. Montrer que $AB - BA$ n'est pas inversible.

**Exercice 2.** Soient $f, g : [0,1] \to [0,1]$. On suppose que $g$ est surjective et monotone, et que
$$\forall x, y \in [0,1], \qquad |f(x) - f(y)| \leq |g(x) - g(y)|.$$
Montrer que $\{ x \in [0,1] \mid f(x) = g(x) \}$ est un intervalle fermé non vide.

**Exercice 3.** Soit $P \in \mathbb{C}[X]$ un polynôme non constant tel que
$$\operatorname{rac}(P) \subset \{ z \in \mathbb{C} \mid \operatorname{Im}(z) > 0 \}.$$
On écrit $P = A + iB$, avec $A, B \in \mathbb{R}[X]$. Montrer que $A$ et $B$ sont scindés à racines réelles.

> [!temoignage]- 13/20
> L'examinateur était globalement très silencieux. Il me laissait largement le temps de réfléchir aux exercices et ne montrait aucun signe de validation des pistes que je proposais. Le premier exercice était très court mais extrêmement désagréable, car il comportait certains passages que je trouvais parachutés. J'ai commencé par écrire que
> $$(A - B)^2 = AB - BA,$$
> quantité que j'ai notée $C$. J'ai ensuite exploré plusieurs pistes, notamment en étudiant les valeurs propres de ces matrices, mais sans parvenir à un résultat concret, ce qui me faisait énormément stresser. L'examinateur est finalement intervenu pour m'indiquer de calculer la quantité $A(A - B)$. J'ai alors trouvé que $A(A - B) = (A - B)B$. Je lui ai expliqué que si l'on supposait que $C$ était inversible, alors $A - B$ le serait également, et on obtiendrait donc
> $$A = (A - B)B(A - B)^{-1}.$$
> Il est intervenu une seconde fois pour me suggérer d'ajouter puis de retrancher $A$ à $B$ au milieu de cette égalité. Après développement et multiplication à gauche par $(A - B)^{-1}$, j'ai obtenu une égalité à laquelle j'ai appliqué la trace. J'ai alors trouvé que $\operatorname{Tr}(I_n) = 0$, ce qui fournissait une absurdité.
>
> Il m'a ensuite proposé un deuxième exercice, plus agréable à résoudre, et m'a demandé de montrer tout d'abord que l'ensemble était non vide. Je lui ai indiqué que l'on pouvait supposer, sans perte de généralité, que $g$ était croissante. On montrait alors que $g$ était continue et, en exploitant l'inégalité de l'énoncé, on en déduisait que $f$ l'était également. J'ai ensuite appliqué le théorème des valeurs intermédiaires à $f - g$, ce qui a permis de conclure que l'ensemble était non vide, puis fermé. J'ai ensuite pris, sous réserve d'existence, deux éléments $a < b$ appartenant à cet ensemble, et supposé qu'il existait un point $c \in \,]a, b[$ tel que $f(c) < g(c)$ par exemple. J'ai tenté d'exploiter l'inégalité, sans aboutir au résultat. À ce stade, j'étais persuadé d'avoir raté mon oral et je pensais obtenir un 7 ou un 8. J'ai malgré tout décidé d'expliquer qualitativement à l'examinateur ce qui se passait à l'aide d'un schéma, en traçant les deux fonctions et en décrivant l'idée géométrique du raisonnement. L'examinateur n'a cependant montré aucune réaction, et j'ai compris qu'il n'était pas convaincu par cette approche. J'ai ensuite essayé de traduire cette intuition de manière rigoureuse en lui expliquant que j'allais m'intéresser à un point particulier représenté sur le schéma. En écrivant cette fois-ci l'inégalité au voisinage de ce point, j'ai finalement obtenu une absurdité, ce qui m'a un peu soulagé.
>
> Il m'a enfin donné un troisième exercice qu'il n'a pas lu sur un support, comme s'il me l'avait énoncé de tête. J'ai commencé par proposer quelques premières idées, notamment le fait qu'il suffisait de démontrer le résultat pour $A$ uniquement, ce que l'examinateur a validé. Je suis ensuite resté bloqué pendant quelques minutes, puis l'oral a pris fin.
