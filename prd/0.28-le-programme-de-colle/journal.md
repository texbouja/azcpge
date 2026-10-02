# Journal — 0.28, le programme de colle

## 2 oct. 2026

**Question → réponse (Sadik).** Trois points posés avant le plan :
- qui pose le programme → **le professeur de la matière** (l'affectation) ;
- la *Planche* → **en lecture seule**, plus pré-remplie et modifiable ;
- les envois → **les trois** : rappel au professeur, avis aux élèves, avis
  aux colleurs.

**Choix de l'agent, à confirmer à la recette** : le rappel part le
**vendredi soir** (les colles du samedi existent ; la semaine suivante
commence lundi) ; pas de brouillon — *Publier* rend visible.

**Chemin écarté — publier pour de vrai depuis la recette de l'agent.** Un
programme publié sur une vraie classe envoie l'avis à ses 29 élèves et à
ses colleurs : pas d'essai sur eux. La logique a été éprouvée en
transaction annulée, les écrans avec des réponses simulées ; la vraie
publication revient au professeur de MP2.

**Chemin écarté — un jetable `staff` pour les écrans du LMS.** `staff` n'a
pas `lms/consulter` (« Votre compte n'a pas accès au LMS ») ; le jetable a
été posé `tutor`.

**Contradiction — l'heure de Casablanca.** Le test du rappel supposait
Casablanca à UTC+1 en octobre ; la base des fuseaux de la machine la met à
UTC+0 ce jour-là. Le test passe en UTC, pour ne dépendre d'aucune version
de cette base. Le code n'en dépend pas : il reçoit le fuseau du centre.

**Choix tenu en recette — le rappel ne part pas ce soir.** Voir le plan,
§ 7 : la crontab attend Sadik.
