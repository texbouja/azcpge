# 0.33.1 — Les rapports des simulations

Sadik, 13 oct. 2026 :

> Dans l'écran *Rapports de colle*, il y a aussi les rapports des
> simulations. J'aimerais les séparer, soit dans des onglets du même écran,
> soit dans un écran *Rapports des simulations* à part.

## Ce que ça donne

L'écran *Rapports de colle* de la direction porte deux onglets en tête,
**Colles** et **Simulations**. Chacun ne montre que les rapports de sa
nature (`seances.type`) ; la période, le filtre, le compte et
l'impression suivent l'onglet actif. L'onglet se retient, comme la période.

**Les onglets plutôt qu'un écran à part** : la simulation se rapporte comme
une colle (0.33, arbitrage 4) et la même direction lit les deux. Un écran
de plus demanderait un droit à lui (une migration) et une entrée de menu,
pour les mêmes lecteurs.

## Ce qu'on ne fait pas

- **Ni l'écran de l'élève** (*Mes rapports* du LMS), ni *Mes tâches* :
  seulement l'écran de la direction.

## Les lots

| lot | | ce qui se montre |
| --- | --- | --- |
| 1 | la nature au serveur | `?nature=colle|simulation` pour l'écran et l'impression ; la colle à défaut ; épreuve |
| 2 | les onglets | *Colles* / *Simulations*, retenus ; poste et téléphone |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« la vérification au téléphone, en ligne ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
