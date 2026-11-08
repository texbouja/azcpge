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

## Après les lots 2 à 4 (3 nov. 2026)

`recette.scolarite@`, même navigateur, mêmes gestes :

| geste | avant | après |
| --- | --- | --- |
| revenir à la racine | 2 lectures entières | **2 `FileNode/changes`** |
| ouvrir *Fichiers*, recharger | 8 lectures entières | la première lecture, puis des `FileNode/changes` ; les autres `FileNode/get` sont des lectures par identifiant d'autres volets |

L'épreuve du lot 4, poste et téléphone : un fichier partagé par
`recette.scolarite@` à `recette@` paraît sous *Partagés avec moi ›
recette_scolarite*, et s'y ouvre. Fichier détruit, accès temporaires
retirés.

**Non mesuré** : un élève et la direction, qui reçoivent le Drive du centre
— aucun compte de recette n'en reçoit ; à leurs appareils.

## Après la fenêtre de fraîcheur (4 nov. 2026)

La vidéo de Sadik (3 nov.) : le volet suivait le clic de 1,5 à 2 s, chaque
navigation demandant encore `FileNode/changes` à chaque compte, l'un après
l'autre. Une liste vérifiée depuis moins de 30 s sert désormais sans appel.

`recette.scolarite@`, ouvrir *Contenu* puis revenir, trois tours :

| | temps | appels `FileNode` |
| --- | --- | --- |
| ouvrir *Contenu* | 60 à 78 ms | 0 |
| revenir à la racine | 56 à 71 ms | 0 |

## Lot 7 — Stalwart v0.16.24, comptes jetables (8 nov. 2026)

Quatre boîtes jetables (A, B, C, D) et un groupe jetable G, B membre de G ;
des jetons du socle à leur nom, rien d'autre. Détruits ensuite, par
identifiant, et recomptés.

| | ce que B voit |
| --- | --- |
| A partage un dossier à G, B pas encore membre | rien |
| B entre dans G | le compte de A et son dossier, **et le compte de G** (son espace) |
| C, compte neuf, partage à G ; B déjà membre | **rien** — ni aussitôt, ni après 6 minutes |
| même valeur d'appartenance réécrite | rien |
| appartenance retirée puis remise | le compte de C et son dossier |
| D partage directement à B | aussitôt |

`maxShares` (objet `Sharing`) : **42** destinataires par nœud.
