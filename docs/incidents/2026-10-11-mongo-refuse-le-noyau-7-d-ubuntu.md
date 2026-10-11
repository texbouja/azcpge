# 2026-10-11 — Mongo refuse le noyau 7 d'Ubuntu

**L'atelier LaTeX est tombé à la mise à jour du système** : Overleaf ne
démarrait plus, parce que sa base, MongoDB 8.0, refusait le noyau neuf —
sur la foi de son seul numéro.

| | |
| --- | --- |
| Service touché | l'atelier LaTeX (`tex.<domaine>` → 502) ; tout le reste sain |
| Durée | ~12 min, du redémarrage à la relance de Mongo |
| Cause | Mongo 8.0.30 refuse les noyaux 6.19 à 7.0.13 en lisant `uname -r` ; Ubuntu numérote `7.0.0-38` un noyau bâti sur Linux 7.0.14 |
| Données perdues | aucune — Mongo s'était arrêté proprement avant le redémarrage |

---

## 1. Ce qui se voyait

Après une mise à jour du système (noyau Ubuntu `7.0.0-38-generic`, nginx
1.28, Docker 29.9) et un redémarrage, la plateforme répondait, mais
`tex.<domaine>` rendait 502. `overleaf-mongo` redémarrait en boucle,
Overleaf avec lui.

## 2. Le diagnostic

Le journal de Mongo était explicite, à chaque essai :

```
MongoDB cannot start: Linux kernel versions 6.19 and newer has a known
incompatibility with this version of MongoDB. See SERVER-121912
```

- **Ce que Mongo craint** : l'allocateur qu'il embarque (TCMalloc) se
  heurte à un changement du noyau (rseq) entre 6.19 et 7.0.13 ; la mémoire
  pourrait s'y corrompre. Plutôt que de risquer ses données, Mongo refuse de
  démarrer (SERVER-121912).
- **Ce que Mongo admet** : depuis 8.0.30 (SERVER-125742), les noyaux 7.0.14+
  et 7.1+, qui rétablissent le comportement attendu.
- **Ce que le noyau est** : `uname -r` dit `7.0.0-38-generic`, mais
  `/proc/version_signature` dit `Ubuntu 7.0.0-38.38-generic 7.0.14`. Ubuntu
  garde le numéro de sa série (7.0.0) et bâtit sur l'amont 7.0.14 : **le
  noyau porte la correction, son numéro ne le dit pas.** Faux positif.

**Pistes écartées.** *Une corruption des données* : le journal de Mongo
montrait un arrêt propre (`mongod shutdown complete`) juste avant le
redémarrage. *Mettre Mongo à jour* : 8.0.30 est déjà la version corrigée ;
d'autres projets rapportent le même refus en 8.3.

## 3. L'épreuve qui a tranché

Un Mongo jetable, même image, **sans volume**, détruit ensuite :

| | résultat |
| --- | --- |
| sans variable | refus au démarrage |
| `GLIBC_TUNABLES=glibc.pthread.rseq=1` | `Waiting for connections` |

## 4. Ce qui a été fait

`GLIBC_TUNABLES=glibc.pthread.rseq=1` posé sur le seul service Mongo du
compose d'Overleaf, avec un commentaire qui dit pourquoi et quand le
retirer ; le compose d'avant gardé à côté. Après recréation de ce seul
conteneur : Mongo sain, jeu de réplicas `ok`, Overleaf reparti seul, comptes
et projets intacts.

**Ce contournement n'est pas officiel.** Il est juste ici parce que le noyau
porte réellement la correction ; sur un noyau 6.19–7.0.13 véritable, il
exposerait Mongo à ce qu'il redoute.

**Chemin écarté** : redémarrer sur l'ancien noyau 6.8, toujours installé —
la voie que MongoDB documente, mais toute la machine recule, et Ubuntu le
retirera. L'exploitant a choisi de rester sur la branche 7.

## 5. Ce qu'on en retient

- **Avant de redémarrer sur un noyau neuf, vérifier les bases qui s'y
  gardent** : Mongo 8.x refuse 6.19–7.0.13 par son numéro.
- **Sur Ubuntu, le numéro du noyau ne dit pas sa base** : lire
  `/proc/version_signature`.
- La sauvegarde de la nuit inclut Overleaf : une base arrêtée l'aurait fait
  échouer quelques heures plus tard.

## 6. La part de l'agent

Rien n'a précédé la mise à jour : aucune vérification des briques
sensibles au noyau n'était prévue, et l'agent n'en avait pas proposé.

## 7. Ce qui reste ouvert

1. **Retirer `GLIBC_TUNABLES`** dès qu'une version de Mongo reconnaît la
   numérotation d'Ubuntu, ou que le noyau d'Ubuntu se numérote 7.0.14+ ou
   7.1+ (`prd/0.10.5-l-exploitation/journal.md`).
2. Une vérification d'avant mise à jour du noyau, avec les briques qui en
   dépendent.
