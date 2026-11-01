# Incidents

Un incident par fichier, nommé par sa date : `AAAA-MM-JJ-ce-qui-est-tombé.md`.
Un incident est un **événement**, pas une décision — d'où la date plutôt qu'un
numéro.

## Ce qui entre ici

Un **comportement erratique et spontané** de la plateforme — un bug, un
échec, une panne — **sans intervention extérieure** (Sadik, 1ᵉʳ nov. 2026).
L'erreur d'un membre qui mène la plateforme à une incohérence est un
**mésusage** : `docs/misuse/`.

## Pourquoi ces fichiers existent

Une panne qu'on répare sans l'écrire se reproduit, et la deuxième fois coûte le
même temps que la première. Ce qui se perd le plus vite n'est pas le correctif —
c'est **le chemin du diagnostic** : ce qu'on a cru d'abord, ce qui a écarté cette
piste, et l'épreuve qui a tranché.

## Ce que chaque rapport porte

| | |
| --- | --- |
| **Ce qui est tombé** | vu de l'utilisateur, pas du journal |
| **La chronologie** | quand ça a commencé, quand on l'a su, quand c'est revenu |
| **Le diagnostic** | y compris les hypothèses fausses, et ce qui les a tuées |
| **La cause** | mécanique, pas morale |
| **Ce qu'on a fait** | et ce qu'on a cassé en le faisant, s'il y a lieu |
| **Ce qui reste ouvert** | un incident refermé trop vite n'est pas refermé |

**Les erreurs de l'agent s'écrivent comme les autres.** Un rapport qui ne
mentionne que les fautes des logiciels est un rapport incomplet, et le lecteur
de l'an prochain n'y trouvera pas ce qu'il cherche.

## Ce qu'un rapport n'est pas

Ce n'est ni une décision — elle va dans `docs/decisions/` — ni un chantier,
qui va dans `prd/`. Quand un incident impose un changement durable, il le
**signale** et renvoie vers l'endroit où ce changement se décide.

## Ce qui mérite d'être versionné, et ce qui ne le mérite pas

Tout incident se consigne ; **tous n'entrent pas dans le dépôt.** Le critère est
une seule question :

> **Quelqu'un qui installe ce produit ailleurs en tirerait-il quelque chose ?**

| | Où | Exemple |
| --- | --- | --- |
| **La leçon** — ce qui casse, comment le reconnaître, quoi changer | **le dépôt** | « le serveur bannit son propre proxy inverse ; voici le test qui le prouve en deux lignes » |
| **L'événement** — nos dates, nos valeurs, ce qu'on a restauré | **la machine**, avec `COMPTES.md` | « le disque s'est rempli le 12 à 3 h » |

Un rapport versionné s'écrit donc **en termes de produit** : `<domaine>` et non
le nom du centre, aucun secret, aucune adresse qui n'éclaire rien : le dépôt
décrit un produit installable, pas une installation.

Sans ce filtre, le dossier devient un journal d'exploitation, et plus personne
ne l'ouvre.
