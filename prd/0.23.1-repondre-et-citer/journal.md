# Journal — 0.23.1

## 21 oct. 2026

**Question — trois choix.** Réponses (Sadik) :
1. réponse citée, fil plat (pas de fils imbriqués) ;
2. la complétion propose ceux qui lisent l'objet (ni les seuls participants,
   ni tout l'annuaire) ;
3. la personne citée, et celle à qui l'on répond, reçoivent l'avis par
   courrier, à la cadence existante (`aAviser`, une heure par fil).

**Chemin écarté — calculer tous les lecteurs d'un objet.** La complétion
cherche d'abord par le nom (une vingtaine de candidats au plus), puis ne
garde que ceux qui lisent, par la règle même du module évaluée pour leur
adresse (`gardeDe`, `acteurPour`, `lecteurDe` du Mur) : jamais l'annuaire
entier passé à la règle.

**Chemin écarté — recopier le message cité dans le texte.** La réponse
garde `reponse_a`, l'identifiant du message visé ; le rappel se compose à
l'affichage (AGENTS, « Données et présentation »).

**Contradiction — vingt candidats ne suffisent pas.** La recette (annonce
lue par trois personnes de la direction) : « ha » trouve 24 noms ; ne passer
à la règle que les 20 premiers aurait pu omettre un lecteur classé plus loin.
`aCiter` examine maintenant par tranches de 20, jusqu'à 8 lecteurs ou
100 candidats.
