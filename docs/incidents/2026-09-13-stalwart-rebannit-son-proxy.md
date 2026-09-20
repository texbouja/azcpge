# 2026-09-13 — Stalwart rebannit son proxy, comme annoncé

**Le deuxième incident de la même cause, vingt-quatre heures après le premier.**
Le rapport du 12 se terminait par « une nouvelle vague de sondes rebannira la
passerelle, et `mail.` retombera ». C'est arrivé le lendemain matin.

| | |
| --- | --- |
| Service touché | `mail.<domaine>` — administration, **API JMAP**, et donc le webmail |
| Panne | 10h52 → 15h03 (heure locale), soit **quatre heures**, sans témoin |
| Découverte | par hasard, en préparant tout autre chose |
| Données perdues | aucune |

---

## 1. Ce qui est tombé

`https://mail.<domaine>` en **502**. Cette fois, contrairement au 12, ce n'est
pas seulement l'administration : le webmail parle au JMAP **depuis le
navigateur**, par ce même hôte. Tout le monde était donc dehors — sauf que
personne n'utilisait encore le webmail ce matin-là.

C'est la nuance qui rend l'incident sérieux malgré son absence de victime : la
même panne, en service, coupe la lecture du courrier pour tout le centre.

## 2. La chronologie

| Heure locale | |
| --- | --- |
| 10h52m07 | un robot demande `/` sur `mail.<domaine>`, puis `//xmlrpc.php?rsd` |
| 10h52m08 | Stalwart bannit `172.22.0.1`, **sans expiration** |
| 10h52m09 | les trois requêtes suivantes du même robot rendent déjà `502` |
| 15h03 | levée du bannissement et redémarrage |

Quatre heures. Le 12, c'était sept. Aucun des deux n'a été signalé par une
alerte : les deux ont été trouvés en cherchant autre chose.

## 3. Le diagnostic, et les deux fausses pistes qui l'ont ralenti

L'épreuve du rapport précédent a tranché en une commande, et c'est le seul
moment où le diagnostic a été rapide :

```sh
curl                       http://127.0.0.1:8080/   # → 000
docker exec stalwart curl  http://127.0.0.1:8080/   # → 302
```

**Première fausse piste — le motif du bannissement, lu comme une explication.**
L'entrée portait `portScanning`. L'agent en a conclu, et l'a écrit, que la cause
différait de celle du 12 : « il vient de connexions à plusieurs ports depuis
l'hôte, que nginx ne voit jamais passer ». C'était faux, et le rapport du 12
suffisait à le savoir — **le bannissement du 12 portait le même motif**.
`portScanning` est l'étiquette que Stalwart met à toute sonde ; elle ne
distingue pas un balayage de ports d'un balayage de chemins.

Conséquence concrète : pendant une heure, la parade a été jugée inefficace
alors qu'elle visait juste, et l'énergie est partie chercher un coupable qui
n'existait pas.

> **La leçon.** Le motif inscrit par un logiciel dit ce que ce logiciel a
> conclu, pas ce qui s'est passé. Un rapport antérieur portant la même étiquette
> vaut réfutation.

**Seconde fausse piste — l'heure sans le lieu.** L'horodatage du bannissement est
en UTC (`2026-09-13T08:52:08Z`) ; la machine journalise en heure locale
(`+0200`). L'agent a cherché dans les journaux de nginx autour de `08:52`
**locales**, c'est-à-dire deux heures trop tôt, et n'a trouvé qu'une vague de
sondes sans rapport — qu'il a failli désigner comme la cause.

C'est la règle du projet retournée contre lui : *un instant n'a pas d'heure tant
qu'on ne dit pas où*. Elle vaut aussi quand on lit, pas seulement quand on écrit.

## 4. La cause

Les journaux d'accès, dans la bonne fenêtre, la donnent sans ambiguïté :

```
10:52:07  "GET / HTTP/1.1"            301   Referer: https://mail.<autre-domaine>//blog//wp-login.php
10:52:08  "GET //xmlrpc.php?rsd"      404   ← dernière requête servie
10:52:09  "GET //blog/robots.txt"     502   ← déjà banni
10:52:09  "GET //blog/"               502
10:52:09  "GET //wordpress/"          502
10:52:09  "GET //wp/"                 502
```

Un robot qui parcourt une liste d'hôtes en `mail.*` — son `Referer` nomme le
site précédent — cherche un WordPress. `//xmlrpc.php` suffit : Stalwart bannit
**immédiatement**, et l'adresse qu'il bannit est celle du proxy, donc celle de
tout le monde.

**Le mécanisme est identique à celui du 12.** Seuls les chemins ont changé.

### Ce que ça dit du terrain

Les sondes ne sont pas un événement, c'est le climat :

```
requêtes de sonde reçues par jour, tous hôtes confondus
  30/08   518      04/09   767      09/09  1498
  31/08  1959      05/09  1253      10/09  1906
  01/09   513      06/09  1181      11/09  2569
  02/09  1878      07/09  2621      12/09  2565
  03/09  3365      08/09  2617      13/09  1895
```

Entre 500 et 3400 par jour, sans exception. La question n'est donc pas *si* une
sonde atteindra `mail.` — c'est **quand**, et combien de fois par mois.

## 5. Ce qu'on a fait

1. **Levée et redémarrage**, selon la procédure du 12 — qui a fonctionné sans
   surprise. Les trois vrais scanneurs bannis (adresses externes) ont été
   laissés en place ; seule la passerelle a été retirée.
2. **Filtre de sondes dans nginx**, versionné cette fois, et **élargi après
   épreuve**. Sa première version — écrite d'après les chemins du 12 — laissait
   passer `//blog/` et `//wp/`, c'est-à-dire deux des quatre chemins de la
   veille. Vérifié depuis : les six chemins de l'attaque rendent `444` et
   n'atteignent plus Stalwart, tandis que `/`, `/account` et l'autoconfiguration
   des clients de messagerie répondent normalement.
3. **`$host` ajouté au format de journal de nginx.** Son absence est ce qui a
   rendu la fausse piste de l'heure difficile à écarter : une ligne d'accès ne
   disait pas quel hôte virtuel était visé.

## 6. Ce que la lecture des réglages a appris, et qui change la suite

En cherchant la correction de fond, l'objet de réglages a été **lu** (jamais
écrit) :

```json
{ "defaultHostname": "", "proxyTrustedNetworks": {}, "maxConnections": 8192,
  "services": { "caldav":…, "carddav":…, "imap":…, "jmap":…,
                "managesieve":…, "pop3":…, "smtp":…, "webdav":… }, … }
```

Deux constats.

**`proxyTrustedNetworks` est vide** — la correction de fond n'a jamais pris, ce
qui est cohérent : la restauration du 12 a ramené l'état antérieur à sa
tentative.

**Et surtout : l'objet contient `services`**, c'est-à-dire la déclaration des
protocoles servis. Or l'écriture qui a bloqué le serveur le 12 ne portait que
trois champs — `defaultHostname`, `defaultDomainId`, `proxyTrustedNetworks`. Si
`set` remplace l'objet plutôt que de le corriger, **cette écriture a effacé
`services`** — et « aucun port n'écoutait » cesse d'être un mystère.

> **L'hypothèse qui en découle :** ce n'est pas `proxyTrustedNetworks` qui a
> bloqué Stalwart, c'est d'avoir remplacé l'objet entier par un fragment. La
> correction de fond serait alors praticable — à condition de n'écrire qu'une
> propriété, et d'avoir relu l'objet complet avant.

Elle n'est pas vérifiée. Elle ne se vérifie qu'en écrivant, donc sauvegarde
fraîche d'abord, retour arrière préparé, et hors de toute urgence — les deux
conditions que le 12 n'avait pas.

**`defaultHostname` est vide**, également hérité de la restauration. Ça ne fait
pas de panne visible, mais c'est le nom que le serveur donne de lui-même en
sortant ; sur un domaine qui ne publie pas encore de DKIM, c'est un mauvais
départ pour tout envoi.

## 7. Ce qui reste ouvert

| | |
| --- | --- |
| **La cause de fond** | toujours là. Le filtre nginx est une liste de refus, et une liste de refus se contourne — la première version de la journée l'a prouvé en une heure |
| **La surveillance** | deuxième panne d'affilée trouvée par hasard. Quatre heures cette fois, sept la précédente |
| **Le relèvement automatique** | rien ne lève le bannissement de la passerelle : il faut un humain, qui doit d'abord savoir |
| **`x:Cache`** | toujours vide depuis la restauration du 12, donc délai de révocation d'un mot de passe non borné |
| **`defaultHostname`** | vide, à reposer |

## 8. Ce que cet incident enseigne

**Une parade écrite d'après un rapport, et non d'après les traces du jour, rate
ce que le rapport ne contenait pas.** Le filtre a été rédigé à partir des chemins
du 12 ; il manquait deux des quatre chemins du 13, qui étaient pourtant dans les
journaux au moment où on l'écrivait.

**Un incident annoncé dans un rapport et laissé ouvert revient.** Le 12 avait
nommé la voie recommandée et l'avait laissée non faite. Vingt-quatre heures.

**Un service indispensable dont la seule protection est une liste de refus reste
fragile.** Ce qui manque n'est pas un motif de plus dans la liste : c'est que
Stalwart voie l'adresse réelle du client, et qu'une panne de cette famille se
relève sans attendre qu'on passe par là.
