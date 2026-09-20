# 2026-09-12 — Stalwart bannit son propre proxy, puis refuse de démarrer

**Deux pannes, dont la seconde causée en réparant la première.**

| | |
| --- | --- |
| Service touché | `mail.<domaine>` — administration, puis **tout** le courrier |
| Première panne | ~02h07 → ~09h00, découverte par une vérification d'état |
| Seconde panne | ~09h00 → ~09h10, **causée par l'agent** |
| Données perdues | aucune. Réglages postérieurs au 10 septembre 23h56 : perdus |

---

## 1. Ce qui est tombé

`https://mail.<domaine>` rendait **502**. Les trois autres hôtes répondaient
normalement. Personne ne l'a signalé : l'administration du courrier ne sert
qu'à l'exploitation, et la panne a duré sept heures sans témoin.

Le courrier lui-même — SMTP, IMAP, JMAP — n'était **pas** touché pendant cette
première phase.

## 2. Ce qui trompait

Tous les signaux ordinaires disaient que le service allait bien :

- le conteneur était `running` et **`healthy`** ;
- `docker logs stalwart` était **entièrement vide** ;
- le port `8080` était publié, et la configuration nginx inchangée.

Seul nginx protestait, et d'une façon qui désigne mal la cause :

```
upstream prematurely closed connection while reading response header
```

Une connexion **acceptée puis coupée** — pas un refus. C'est la signature d'un
bannissement, pas d'un service mort.

## 3. L'épreuve qui a tranché

Comparer l'intérieur et l'extérieur du conteneur :

```sh
curl                       http://127.0.0.1:8080/   # → 000, coupé
docker exec stalwart curl  http://127.0.0.1:8080/   # → 302, parfait
```

Stalwart allait bien. C'est **l'hôte** qui ne pouvait plus lui parler.

Et c'est dans ce sens qu'il fallait chercher : d'abord le journal **du serveur**
qui refuse, pas celui du client qui échoue.

## 4. La cause

```
x:BlockedIp/get →  172.22.0.1   portScanning   2026-09-12T02:07:04Z   expire=None
```

`172.22.0.1` est la **passerelle Docker** par laquelle nginx joint Stalwart.

Cette nuit-là, un robot a sondé l'hôte avec des chemins WordPress —
`/blog/?rest_route=/wp/v2/users`, `/blog/wp/v2/users`, et d'autres. **643
requêtes** d'un même client externe. Toutes relayées par nginx, donc toutes
présentées à Stalwart avec **la même adresse source** : celle du proxy.

Le réglage `scanBanPaths` bannit **immédiatement** sur des motifs comme
`*/wp-*`, `*wordpress*`, `*.php*`. Stalwart a donc fait exactement ce pour quoi
il est réglé — et coupé la seule voie d'accès légitime.

> La documentation de Stalwart décrit ce scénario mot pour mot : « *every
> request appears to come from the proxy and Stalwart's automatic banning then
> locks the proxy out, which in turn locks every user out.* »

**Le bannissement était sans expiration.** Il ne se serait jamais levé seul.

## 5. La levée

Depuis l'intérieur du conteneur, l'hôte étant banni :

1. `x:BlockedIp/get` — relever l'`id` de l'entrée en `172.*` ;
2. `x:BlockedIp/set` avec `destroy` ;
3. **`docker restart stalwart`.**

L'étape 3 n'est pas facultative : après la destruction de l'entrée, l'accès
restait coupé. Comme tout réglage sur cette installation, **un réglage écrit
n'est pas un réglage appliqué**.

## 6. La seconde panne, causée en voulant corriger le fond

Le correctif documenté est `proxyTrustedNetworks` — déclarer nginx de confiance
pour que Stalwart lise l'adresse réelle du client au lieu de celle du proxy.

L'écriture a été acceptée :

```json
x:SystemSettings/set → updated: true
{"defaultHostname":"mail.<domaine>", "defaultDomainId":"b",
 "proxyTrustedNetworks":{"127.0.0.0/8":true,"::1":true,"172.16.0.0/12":true}}
```

Après redémarrage, **Stalwart ne servait plus rien** :

- le processus tournait, le conteneur était `unhealthy` ;
- **aucun port n'écoutait** — ni 8080, ni 25, ni 465, ni 587, ni 993 ;
- la sortie était **entièrement vide**, y compris relancé au premier plan, hors
  de Docker, avec les mêmes volumes.

Cette fois le courrier entier était à terre.

**Aucun diagnostic n'était possible**, et aucune réparation non plus : la
configuration de Stalwart vit dans RocksDB, il n'y a pas de fichier à corriger,
et l'API — seul chemin vers cette configuration — n'écoutait plus. Le serveur
était devenu irréparable par lui-même.

### Ce qui a sauvé la situation

Une sauvegarde de `/opt/mail/data` prise la veille à 23h56, **avant** une autre
intervention. Restaurée conteneur arrêté, Stalwart est revenu sain
immédiatement.

Coût : les réglages postérieurs à cette sauvegarde ont été perdus. Il a fallu
rebasculer l'annuaire sur l'OIDC, et les réglages de cache du 10 septembre —
la mitigation du délai de révocation — **n'ont pas été rétablis**.

### Ce que l'agent aurait dû faire autrement

- **Sauvegarder avant d'écrire un réglage**, pas seulement avant une migration.
  La sauvegarde qui a sauvé était là par chance, prise pour autre chose.
- **Ne pas enchaîner** le correctif de fond sur la réparation d'urgence. Le
  service venait de revenir ; il fallait s'arrêter là, et traiter la cause
  structurelle à froid, avec une sauvegarde fraîche et un créneau annoncé.

## 7. Ce qui reste ouvert

**La cause de fond n'est pas corrigée.** Une nouvelle vague de sondes rebannira
la passerelle, et `mail.` retombera.

Trois voies, par ordre de risque croissant :

| Voie | Ce qu'elle vaut |
| --- | --- |
| **Filtrer les chemins de sonde dans nginx** — renvoyer `444` sur `*wp-*`, `*.php`, `/blog/…` | Ne touche pas Stalwart, donc sans risque. Le robot n'atteint plus le serveur, qui n'a plus rien à bannir. **La voie recommandée.** |
| Relever le seuil de bannissement de l'écouteur HTTP | Retarde le problème, ne le supprime pas |
| `proxyTrustedNetworks` | La vraie correction — mais c'est elle qui a bloqué le serveur. À ne retenter qu'avec sauvegarde fraîche et retour arrière préparé |

**Les réglages de cache sont à reposer** : `x:Cache` est vide depuis la
restauration, donc le délai de révocation d'un mot de passe changé est de
nouveau non borné.

**La surveillance manque.** Sept heures de panne sans témoin, sur un hôte qui
rend `502` : une vérification périodique des quatre hôtes l'aurait signalée le
matin même.

## 8. Ce que cet incident enseigne

**Un conteneur « healthy » ne dit rien de l'accessibilité du service.** La sonde
de santé interroge le service depuis l'intérieur, précisément là où le
bannissement ne s'applique pas.

**Un journal vide n'est pas un journal rassurant.** Dans les deux pannes, la
sortie était muette — et dans la seconde, c'était le seul symptôme disponible.

**Une configuration qui ne vit que dans une base, atteignable par une seule
API, n'a pas de porte de secours.** C'est une propriété de Stalwart qu'il faut
connaître avant d'écrire, pas après.
