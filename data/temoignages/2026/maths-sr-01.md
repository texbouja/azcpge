---
matiere: mathematiques
session: 2026
concours: ENS
epreuve: Maths SR
numero: 1
chapitres:
  - Polynômes et fractions rationnelles
  - Espaces préhilbertiens réels
  - Intégration
---

Soit
$$P = \prod_{i=1}^{N} (X - \alpha_i) = \sum_{k=0}^{N} a_k X^k \in \mathbb{C}[X]$$
un polynôme unitaire. On définit
$$H(P) = \max_{z \in \mathbb{U}} \frac{|P(z)|}{\sqrt{|a_0|}},$$
où $\mathbb{U}$ désigne le cercle unité.

1. Montrer que
   $$\frac{\sum_{k=0}^{N} |a_k|^2}{|a_0|} \leq H(P)^2 \leq (N+1) \frac{\sum_{k=0}^{N} |a_k|^2}{|a_0|}.$$
2. On pose $\ln^+(x) = \max(0, \ln x)$, et
   $$h(P) = \frac{1}{2\pi} \int_0^{2\pi} \ln^+\left( \frac{|P(e^{i\theta})|}{\sqrt{|a_0|}} \right) d\theta.$$
   Montrer que $h(P) \leq \ln H(P)$.
3. On admet la formule de Jensen : si $f$ est développable en série entière de rayon $R > 1$, si ses zéros dans le disque unité sont $z_i$, et si $f$ ne s'annule pas sur $\mathbb{U}$, alors
   $$\frac{1}{2\pi} \int_0^{2\pi} \ln|f(e^{i\theta})|\, d\theta = \ln|f(0)| + \sum_i \ln\left( \frac{1}{|z_i|} \right).$$
   Montrer que le résultat reste vrai pour les polynômes, même s'ils s'annulent sur $\mathbb{U}$.
4. Montrer que
   $$\prod_{i=1}^{N} \max\left( |\alpha_i|, \frac{1}{|\alpha_i|} \right) \leq e^{2h(P)}.$$

> [!temoignage]- 14,7/20
> Il s'agissait de mon tout premier oral de mathématiques à l'ENS. J'avais déjà passé les TIPE ainsi qu'un autre oral juste avant, et j'entrais donc dans la salle assez confiant. L'examinateur était jeune, très souriant et mettait rapidement à l'aise. Après m'avoir remis l'énoncé, il m'a laissé environ cinq minutes de réflexion. Dès la première question, j'ai remarqué que la deuxième inégalité, lue de gauche à droite, faisait fortement penser à une application de l'inégalité de Cauchy–Schwarz. Je l'ai signalé à l'examinateur, qui m'a confirmé que c'était bien la bonne piste. Après quelques calculs, j'ai obtenu le résultat. Il m'a ensuite demandé le cas d'égalité. J'ai malheureusement répondu un peu trop vite en invoquant le cas d'égalité associé au produit scalaire usuel, ce qui était incorrect dans ce contexte. Je me suis toutefois rapidement rendu compte de mon erreur et, après environ une minute de réflexion, j'ai corrigé mon raisonnement sans aide de l'examinateur. Pour la première inégalité, j'avais déjà rencontré une idée similaire auparavant : il suffisait essentiellement d'intégrer sur le cercle unité. Cette approche a été appréciée par l'examinateur. La deuxième question ne présentait pas de difficulté majeure. En revanche, voulant gagner du temps, j'ai voulu aller trop vite et j'ai commis quelques erreurs de calcul et de rédaction que l'examinateur m'a fait corriger. La troisième question est celle qui m'a le plus pénalisé. J'ai tout simplement mal lu l'énoncé et je suis parti dans une direction qui ne répondait pas à la question. L'examinateur a essayé de comprendre la démarche que je développais, pensant qu'il s'agissait peut-être d'une approche originale, alors qu'en réalité je traitais un autre problème. Je ne me suis rendu compte de cette mauvaise lecture qu'à la toute fin de l'oral. Heureusement, l'examinateur était particulièrement bienveillant et ouvert aux différentes approches, ce qui a rendu cet échange beaucoup plus agréable malgré cette erreur. Malgré une prestation que je qualifierais de moyenne, j'ai obtenu la note de 14,7/20.
>
> **Conseils.** Avec le recul, je pense que la confiance en soi a joué un rôle important. À chaque question, je répondais avec assurance, quitte à me tromper au départ, puis je rectifiais mon raisonnement lorsque je repérais mon erreur. Il est préférable d'assumer une démarche, puis de la corriger si nécessaire, plutôt que de rester bloqué. Les sujets de Maths SR m'ont semblé globalement très abordables. La difficulté réside moins dans les techniques mathématiques que dans la gestion du temps, la concentration et la qualité de la lecture de l'énoncé. Mon principal conseil est donc de trouver le bon équilibre entre rapidité et rigueur : aller suffisamment vite pour traiter un maximum de questions, sans pour autant sacrifier la précision du raisonnement. Avec une bonne concentration et une lecture attentive des questions, il est tout à fait possible d'obtenir une excellente note.
