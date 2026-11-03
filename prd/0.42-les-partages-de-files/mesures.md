# 0.42 — Les mesures

## Avant (3 nov. 2026, lot 1)

**Sur la machine**, au nom du compte des tâches (il voit tout le Drive du
centre, comme la direction le relisait) :

| | temps | requêtes |
| --- | --- | --- |
| tout le Drive du centre (768 nœuds), comme *Files* le lit | 93 à 352 ms | 3 |
| `FileNode/changes` depuis l'état, rien de neuf | 3 à 8 ms | 1 |
| un sous-arbre par `ancestorId` (`Programmes`, 18 nœuds) | 10 ms | 1 |

**Dans un navigateur**, `recette.scolarite@` — deux nœuds à elle, aucun
partage :

| geste | temps | lectures de nœuds |
| --- | --- | --- |
| ouvrir *Fichiers* | 2,9 s | **8** `FileNode/get` |
| revenir à la racine | 0,6 s | 2 |
| recharger la page | 2,7 s | 8 |

Ce que cela dit : *Files* relit la liste entière **huit fois à l'ouverture**
et deux fois par navigation, pour un compte de deux nœuds ; pour la
direction, chacune de ces lectures porte en plus sur les 768 nœuds du Drive
du centre, en trois requêtes. La lenteur est la répétition, non le serveur.

Aucun compte de recette ne reçoit de partage du Drive du centre : la mesure
d'un élève ou de la direction se fait à l'épreuve, sur leurs appareils.
