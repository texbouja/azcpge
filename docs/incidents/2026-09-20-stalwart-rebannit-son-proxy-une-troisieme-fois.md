# 2026-09-20 — Stalwart rebannit son proxy, une troisième fois

**Le troisième incident de la même cause en huit jours.** Le rapport du 13 se
terminait par « la cause de fond est toujours là ». Elle l'était.

| | |
| --- | --- |
| Service touché | `mail.mpstar.ma` — webmail, API JMAP, `stalwart-cli`, et le SIS qui s'y authentifie |
| Panne | 08h49 → 12h20 UTC, soit **3 h 31** |
| Découverte | par hasard, en vérifiant un écran du SIS |
| Données perdues | aucune |

---

## 1. Ce qui est tombé

`https://mail.mpstar.ma` en **502**, et avec lui tout ce qui s'authentifie
auprès de Stalwart par HTTP : le webmail, le module SIS, et `stalwart-cli`.

Les ports du courrier — 25, 465, 587, 993 — sont publiés en direct et ne
passent pas par la passerelle bannie : la remise du courrier n'est pas touchée.
**Ce point n'a pas pu être vérifié depuis la machine**, qui est précisément
l'adresse bannie.

## 2. Le diagnostic, en deux commandes

L'épreuve des rapports précédents tranche toujours aussi vite :

```sh
curl                       http://127.0.0.1:8080/jmap/session   # → 000, connexion muette
docker exec stalwart curl  http://127.0.0.1:8080/jmap/session   # → 200
```

Le serveur va bien. C'est le chemin qui est coupé.

La liste des bannissements le confirme — douze entrées, toutes `portScanning`,
onze externes et légitimes depuis le 9 septembre, et une :

```
172.22.0.1   portScanning   2026-09-20T08:49:00Z   expiresAt: null
```

`172.22.0.1` est la passerelle du réseau `annuaire`, c'est-à-dire **l'adresse
par laquelle nginx atteint Stalwart**. Bannie sans expiration.

## 3. Une attribution fausse, corrigée en cours de diagnostic

L'agent a d'abord écrit « c'est de mon fait », supposant que ses propres appels
JMAP de la nuit avaient déclenché le bannissement. **L'horodatage le réfute** :
08h49 UTC, alors que les appels en question sont antérieurs de plusieurs heures
et les suivants postérieurs de trois.

> **La leçon.** Se désigner coupable sans lire l'horloge coûte autant qu'accuser
> à tort : dans les deux cas on cesse de chercher.

## 4. La cause de fond, inchangée depuis le 12 septembre

Stalwart bannit **l'adresse qu'il voit**. Derrière un relais, c'est toujours
celle du relais. Donc :

- une sonde venue de n'importe où fait bannir la passerelle ;
- **la passerelle est l'adresse de tout le monde** — le service tombe pour
  tous ;
- **le vrai scanneur n'est jamais bloqué**, son adresse étant masquée par le
  relais.

La protection s'applique exactement à l'envers de son intention.

Les sondes ne sont pas un événement mais un climat : le rapport du 13 relevait
entre 500 et 3 400 requêtes de sonde par jour, sans exception sur quinze jours.
La question n'est pas *si*, mais *quand*.

## 5. Ce qui a été trouvé cette fois, et qui change tout

Les deux tentatives précédentes ont visé **`proxyTrustedNetworks`**. La
documentation de la version posée le décrit ainsi :

> *Enable **proxy protocol** for connections from these networks.*

Ce n'est pas le réglage du `X-Forwarded-For` : c'est celui du **protocole
PROXY**. Le poser globalement fait attendre à Stalwart un en-tête PROXY sur
**tous** ses écouteurs, HTTP compris — que nginx n'envoie jamais. D'où
`invalid proxy header`, et un 502 sur tout. C'est exactement ce que décrit la
discussion 343 du dépôt amont, et cela explique la seconde panne du 12
septembre sans avoir besoin de l'hypothèse du fragment écrasant `services`.

**Le bon levier est ailleurs, sur un autre objet :**

| | |
| --- | --- |
| `x:Http.useXForwarded` | *« utiliser l'en-tête `Forwarded` ou `X-Forwarded-For` pour déterminer l'adresse du client »* |

Il n'a jamais été posé : `x:Http` n'a aucune instance, donc la valeur est à son
défaut.

Et **nginx envoie déjà l'en-tête** — `proxy_set_header X-Forwarded-For
$proxy_add_x_forwarded_for` dans `snippets/proxy-common.conf`, inclus par le
vhost de `mail.`. Il ne manquait que de dire à Stalwart de le lire.

## 6. Ce qui reste ouvert à l'heure de ce rapport

| | |
| --- | --- |
| **Le bannissement** | levé à 12h20. La première commande transmise était fausse — `x:BlockedIp/delete` n'existe pas, le verbe JMAP est `set`/`destroy` — et elle a échoué en silence sous un `curl -s` dont personne n'a lu la réponse |
| **La correction de fond** | traitée au chantier `prd/0.05` : contenue, pas supprimée. Voir son § 8 |
| **La surveillance** | troisième panne d'affilée trouvée par hasard ; trois, quatre et sept heures |
| **Le relèvement** | rien ne lève un bannissement interne : il faut un humain, qui doit d'abord savoir |

## 7. Ce que cet incident enseigne

**Un réglage se lit avant de se poser.** Deux pannes ont été causées en
actionnant un levier dont la description disait qu'il faisait autre chose. La
règle du dépôt — *la doc de la version posée fait autorité, avant tout essai* —
s'appliquait mot pour mot.

**Une cause de fond laissée ouverte revient, et à intervalle court.** Huit
jours, trois fois. Le coût cumulé des trois pannes dépasse largement celui de
la correction.

**Un rapport d'incident vaut ce qu'on en relit.** Celui du 13 contenait déjà
`proxyTrustedNetworks: {}` et la mention du protocole PROXY. Ce qui manquait
n'était pas l'information : c'était d'aller lire la description du champ.
