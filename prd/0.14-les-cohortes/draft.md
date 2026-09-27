# Les cohortes

*Transmis par Sadik le 27 sept. 2026, en séance, et recopié tel quel.*

Pour appuyer la structure LMS, ne voudrait-il pas mieux ajouter la notion LMS usuelle de cohorte ?
Les groupes de colles deviennent des cohortes par exemple, comme on peut former d'autres cohortes pour differents besoins sans qu'elles aient d'existence propre dans l'annuaire stalwart mais qui suivent des regles inscrites dans le RBAC.

---

1. Oui, la cohorte doit avoir une nature (c'est aussi usuel). 'Soutien' (nom interne soutien) et 'Simulation de l'oral' (nom inerne simulation) en feront partie, mais aussi les natures déjà en place et qui s'y prètent bien : TP, Préparation, Colle...
Une cohorte est donc une structure avec
- un groupe d'élèves,
- des profs attachés (les organisateurs, animateurs),
- une nature
- une période de vie.
2. on n'avait pas prévu la notion de cohorte, un oubli qu'on doit rattraper. Le groupe de colle y trouve un meilleur modéle. Cela vaut peut être aussi pour le TP.  La classe devient une structure rigide qui se décide dès le début de l'année par inscription sans activité attachée. La cohorte est plus dynamique et peut s'attacher à une activité (nature)
3. Je crois que les droits ACL gagneraient à devenir plus atomique. Je n'en saisis toutefois pas les conséquences pour la base de code en place.  On pourrait aussi calquer les droits sur les cohortes. Une cohorte précise les droits des membres selon sa nature à sa naissance (à ajouter donc aux autres attributs ci-dessus d'une cohorte). Les classes gardent leurs droits annuaires.
4. c'est ça, moyennant des ajustement qui prennent en compte les points précédents.

Les droits qu'il faut prévoir pour une cohorte après sa création: éditer, lire seulement, commenter (à venir). Les publications des profs sont fondamentalement des cohortes, dont les élèves sont ceux de la classe.
