# 0.05 — Mail hors proxy

Trois pannes en huit jours, la même à chaque fois, et la troisième était en
cours quand ce plan s'est écrit. Ce chantier ne livre pas une fonction : il
retire une cause.

## 1. Ce qui se passe

Stalwart se défend seul contre les sondes : au bout de quelques requêtes
suspectes, il bannit l'adresse qui les envoie. C'est une bonne protection, et
elle marche.

Mais **il ne voit jamais l'adresse du visiteur**. Entre lui et Internet il y a
nginx, et tout arrive donc sous une seule et même adresse — celle du relais.
Ce qu'il bannit n'est pas le visiteur : c'est la porte.

Trois conséquences, et les trois sont mauvaises :

- **le service tombe pour tout le monde** — webmail, module SIS, outils
  d'administration. Tout passe par cette porte ;
- **le bannissement ne s'efface pas.** Il est posé sans expiration ; il faut
  qu'un humain le retire, et donc qu'un humain s'en aperçoive ;
- **le visiteur, lui, n'est jamais bloqué.** Son adresse n'a jamais été vue.
  La protection s'applique exactement à l'envers de son intention.

Et ce n'est pas rare. Entre cinq cents et trois mille quatre cents sondes par
jour arrivent sur les hôtes du centre, sans exception sur quinze jours de
mesure. La question n'est pas de savoir si l'une atteindra `mail.`, mais
combien de fois par mois.

## 2. Ce qui a été tenté deux fois, et pourquoi cela a empiré

Les deux incidents précédents ont visé un réglage nommé **« réseaux de
confiance du relais »**. Le nom promet exactement ce qu'on cherche. Sa
description dit autre chose :

> *Active le **protocole PROXY** pour les connexions venant de ces réseaux.*

Le protocole PROXY est un autre mécanisme : le relais préfixe chaque connexion
d'un petit en-tête technique que le serveur lit. nginx ne le fait pas pour le
web — il envoie du HTTP ordinaire. Résultat : Stalwart s'est mis à **attendre
un en-tête qui n'arrivait jamais**, et a cessé de répondre sur tous ses
ports. La panne du 12 septembre, la plus longue des trois, a été causée en
réparant la précédente.

## 3. Le bon levier, et il est ailleurs

Il existe un second réglage, sur un autre objet, qui dit ce qu'on veut :

> *Utiliser l'en-tête `Forwarded` ou `X-Forwarded-For` pour déterminer
> l'adresse du client.*

C'est la façon normale dont un serveur web apprend qui lui parle à travers un
relais, et elle est documentée par l'éditeur.

**Deux choses rendent la correction courte :**

- **nginx envoie déjà cet en-tête** à Stalwart. Il est posé depuis toujours
  dans les réglages partagés du relais ; personne n'avait dit à Stalwart de le
  lire ;
- **le réglage n'a jamais été touché.** L'objet qui le porte est vierge, donc
  il n'y a rien à préserver en écrivant — ce qui écarte l'accident du 12, où
  une écriture partielle avait effacé le reste.

Une fois posé, Stalwart bannira l'adresse réelle du visiteur. La protection se
remet à l'endroit : le scanneur est bloqué, la porte reste ouverte.

## 4. Ce qui ne suffit pas, et qu'on garde quand même

Le relais filtre déjà les chemins de sonde connus — `wp-login.php`,
`xmlrpc.php` et leurs voisins — et les renvoie sans les transmettre. C'est ce
qui a limité les dégâts depuis le 13.

**Mais une liste de refus se contourne**, et elle l'a été : la première version
du filtre, écrite d'après les chemins de la veille, laissait passer deux des
quatre chemins de l'attaque suivante. On la garde — elle épargne du bruit —
sans compter dessus.

## 5. Ce qu'on fait

**Lot 1 — poser le réglage.** Sauvegarde d'abord, relecture de l'objet entier,
écriture d'une seule propriété, et retour arrière préparé. Les deux incidents
précédents ont montré ce que coûte l'ordre inverse.

**Lot 2 — l'éprouver pour de bon.** Une sonde volontaire, depuis une adresse
connue, doit faire bannir **cette adresse** et non la passerelle. Tant que
cette épreuve n'a pas été faite, la correction n'est qu'une intention — c'est
précisément ce qui a manqué aux deux tentatives précédentes.

**Lot 3 — que la panne se voie.** Les trois incidents ont été découverts par
hasard, après trois, quatre et sept heures. Il faut qu'une coupure de cette
famille se signale toute seule.

**Lot 4 — que la porte ne se referme plus jamais.** Même le bon réglage posé,
une adresse interne ne devrait pas pouvoir être bannie sans expiration : c'est
la différence entre une panne de dix minutes et une panne d'une nuit.

## 6. Ce qu'on ne fait pas

- **Le protocole PROXY sur les ports du courrier.** Ils sont publiés en
  direct : Stalwart y voit déjà l'adresse réelle, et il n'y a rien à corriger.
  L'y introduire ajouterait une panne possible sans bénéfice.
- **Désactiver la défense automatique.** Elle protège réellement ; ce qui est
  cassé est ce qu'elle regarde, pas ce qu'elle fait.

## 7. Ce qui reste à trancher

**Le sort du filtre de sondes du relais**, une fois la cause traitée. Le garder
coûte une liste à maintenir ; le retirer rend Stalwart seul juge — ce qui sera
enfin correct, mais fera monter le nombre de bannissements réels.

**Jusqu'où va la supervision.** Surveiller cet hôte est simple ; en faire une
surveillance de tout le socle est un chantier à part, et mieux vaut le dire
maintenant que de le découvrir en route.

## 8. État au 20 septembre — le service est revenu, la cause est contenue

**Le service est rétabli** : `mail.mpstar.ma` répond, le webmail et le module
SIS avec lui, et aucune adresse interne n'est bannie.

**Le chantier n'est pas clos pour autant.** Ce qui a changé est l'ampleur des
dégâts, pas leur origine.

| Lot | |
| --- | --- |
| 1 — poser le réglage | **fait**, et vérifié : rien d'autre n'a bougé dans l'objet |
| 2 — l'éprouver | **fait le 23 sept.**, par le lot 5 : le réglage d'en-tête n'y suffisait pas, sortir du relais oui (§ 10) |
| 3 — que la panne se voie | **fait** : le serveur journalise enfin, et une sentinelle veille toutes les cinq minutes |
| 4 — que la porte ne se referme plus | **fait** : plus aucun bannissement définitif |

### Ce que ça change concrètement

| | avant | maintenant |
|---|---|---|
| durée d'une panne de cette famille | **indéfinie** — 7 h, 4 h, 3 h 30 | **5 minutes** au pire, la sentinelle relevant |
| qui s'en aperçoit | personne, trois fois par hasard | la sentinelle, et elle l'écrit |
| journal du serveur | **inexistant** | écrit, tourné chaque jour |

### Ce qui reste, et ce qui le bloque

**La cause de fond est intacte** : Stalwart ne voit pas l'adresse de ses
visiteurs sur le chemin HTTP, parce qu'un relais s'y interpose. Le réglage
d'en-tête ne la corrige pas — la défense anti-force-brute décide **avant** que
l'en-tête ne soit lu, et c'est une limite du logiciel, pas de sa
configuration.

La seule correction complète est de **sortir le courrier de derrière le
relais**, en lui donnant une adresse à lui. Elle demande une adresse IP
supplémentaire chez l'hébergeur — **décision mise de côté par Sadik le 20
septembre**, et le chantier reste ouvert à ce titre.

Elle suppose aussi que Stalwart termine lui-même le TLS, donc qu'il **charge
son certificat** — ce qu'il ne fait pas aujourd'hui, servant un certificat
auto-signé sur IMAPS et SMTPS. Ce point-là ne dépend de rien d'autre et
pourrait se faire seul.

## 9. Lot 5 — l'adresse à lui (23 sept. 2026)

**Le blocage est levé** : Sadik a acquis une seconde adresse IP. Ce lot
exécute la correction que le § 8 nommait sans pouvoir la faire, et Sadik y
ajoute une exigence : *« une conf firewall plus solide devrait peut-être être
mise en place, en plus des protections propres à Stalwart »*.

### 9.1 Ce que l'état des lieux a corrigé dans la question

Trois constats relevés sur la machine avant d'écrire une ligne. Les trois
changent le périmètre.

**Seul le chemin HTTP est derrière le relais.** Les ports du courrier — 25,
465, 587, 993 — sont déjà publiés en direct par le conteneur, et les trois
incidents ne les ont jamais touchés : « la remise du courrier n'est pas
touchée » (rapport du 20 sept.). Ce qui tombait, c'est `https://mail.mpstar.ma`
— JMAP, le webmail, le SIS qui s'y authentifie, `stalwart-cli`.

> **Le lot est donc beaucoup plus petit qu'il n'y paraît** : on déplace **une
> seule surface**, le HTTPS, et on ne touche ni au courrier, ni à sa
> réputation, ni à son enregistrement inverse.

**`ufw` ne protège pas ce que Docker publie.** La chaîne `FORWARD` les
ordonne ainsi :

```
1  DOCKER-USER
2  DOCKER-FORWARD
3+ ufw-before-forward, ufw-after-forward, …
```

Docker fait son `DNAT` en `PREROUTING` et accepte en `DOCKER-FORWARD`, **avant**
que la moindre règle `ufw` ne soit consultée. Les quatre règles `ufw` qui
portent fièrement « SMTP entrant (MX Stalwart) », « IMAPS (Stalwart) » sont
donc **décoratives** : le trafic atteint le conteneur qu'elles soient là ou
non. Et `DOCKER-USER`, la seule chaîne qui précède Docker, est **vide**.

> Autrement dit : **aujourd'hui, rien ne filtre les ports de Stalwart sauf
> Stalwart**. Ce n'est pas une conséquence du déplacement à venir — c'est
> l'état actuel, et il vaut d'être su.

**La machine n'a qu'une adresse.** `169.58.239.245` sur `eth0` ; la seconde
n'est pas encore posée sur l'interface.

### 9.2 La forme retenue

| | reste sur l'IP actuelle | passe sur la seconde IP |
| --- | --- | --- |
| nginx — `az.mpstar.ma`, les autres hôtes | oui | |
| courrier **sortant** — réputation, PTR | **oui**, la machine émet toujours depuis IP1 | |
| courrier **entrant** — 25 | | **oui, malgré le § — voir 9.10** : le `MX` pointe le *nom*, qui a suivi |
| `mail.mpstar.ma` — HTTPS, JMAP, autoconfig | | **oui, servi par Stalwart lui-même** |

nginx garde `IP1:443`, le conteneur publie `IP2:443`. Les deux cohabitent sans
se gêner. `mail.mpstar.ma` change d'enregistrement `A` et cesse de passer par
le relais.

**Pourquoi ne pas tout déplacer.** Une adresse neuve n'a **aucune réputation**,
pas d'enregistrement inverse, et un passé inconnu des listes de blocage. Y
déplacer l'émission du courrier, c'est risquer que le centre ne soit plus
distribué — un dommage bien pire que celui qu'on répare. Le courrier reste où
il est ; on ne déplace que ce qui tombait.

### 9.3 Ce que le déplacement expose, et ce qu'on met en face

| ce qui change | le risque | la réponse |
| --- | --- | --- |
| Stalwart sert HTTPS en direct | toutes les sondes d'Internet l'atteignent, là où le relais en filtrait une partie | c'est **voulu** : il verra enfin la vraie adresse et bannira le bon coupable. Le filtre de sondes du relais disparaît avec lui, et c'est le but |
| le tableau de bord `/admin` devient joignable de l'extérieur | surface d'administration exposée | il est **déjà fermé** (404) et ne s'ouvre que par le CLI, procédure dans le coffre. À vérifier après bascule |
| TLS n'est plus terminé par nginx | Stalwart sert aujourd'hui un certificat **auto-signé** sur IMAPS/SMTPS | **prérequis bloquant** : Stalwart doit charger un vrai certificat. ACME chez lui, ou recopie du certificat existant |
| `DOCKER-USER` vide | rien ne filtre les ports publiés | poser les règles **là**, et pas dans `ufw` qui ne les voit pas |
| le SIS s'authentifie auprès de Stalwart | un bannissement ferme aussi le SIS | inchangé par ce lot ; c'est le sujet de l'étude sur l'autorité d'identité |

### 9.3 bis — Deux obstacles relevés le 23 sept. au soir

**nginx écoute sur *toutes* les adresses.** Les sockets ouverts sont
`0.0.0.0:80` et `0.0.0.0:443`. Dès que la seconde adresse sera posée sur
`eth0`, nginx y répondra aussi — et **Docker ne pourra pas publier Stalwart
sur `IP2:443`**, le port étant déjà tenu.

> Il faut donc **épingler nginx sur IP1 avant tout le reste** : chaque
> `listen` devient `169.58.239.245:443 ssl` (et `:80`). C'est un geste à
> risque — mal fait, il éteint tous les hôtes à la fois — et il précède
> l'étape 3.

**Fait le 23 sept.** Seize directives IPv4 sur huit vhosts. Les seize lignes
`[::]` sont **laissées telles quelles** : depuis nginx 1.3.4 `ipv6only` vaut
`on` par défaut, ces sockets sont donc purement IPv6 et n'entrent pas en
conflit avec une seconde adresse IPv4 — vérifié, `ss` montre bien quatre
sockets distinctes.

**Et le rechargement ne suffit pas — il échoue, en rendant `0`.** C'est la
trouvaille de l'étape, et elle vaut d'être retenue :

```
[emerg] bind() to 169.58.239.245:443 failed (98: Address already in use)
[emerg] still could not bind()
```

nginx ne peut pas lier l'adresse précise tant que **ses propres** sockets
`0.0.0.0:443` tiennent le port : le noyau refuse un `bind` spécifique sous un
`bind` joker, quel que soit `SO_REUSEADDR` des deux côtés (éprouvé sur un
jetable avant d'y croire). nginx s'est bien conduit — configuration refusée,
anciens workers gardés, **aucune coupure**. Mais `systemctl reload nginx` a
rendu **0** : `nginx -s reload` envoie un signal et sort victorieux sans
savoir ce que le maître en fait. Une barrière qui ne barre pas, de la même
famille que celle trouvée dans `bascule.sh`.

> **L'épinglage exige donc `restart`, pas `reload`.** Et tant qu'il n'est pas
> fait, la configuration sur disque diffère de celle qui tourne — un état
> qu'on ne laisse pas derrière soi : le prochain redémarrage, une mise à jour
> de paquet ou un `reboot` l'appliquerait sans témoin. **On termine ou on
> revient en arrière, jamais entre les deux.**

Contrôle après redémarrage : les trois hôtes vivants (`az`, `mail`,
`mpstar.ma`) répondent. Les quatre en 502 (`sis`, `pim`, `login`, `tex`)
l'étaient **avant** — aucun amont n'écoute, ce sont les hôtes de la pile gelée
le 9 sept. `lms` n'a pas de bloc TLS, donc pas de HTTPS : normal aussi.
Sauvegarde du filet dans `/root/sauvegardes/nginx-20260923-032613`.

**Le renouvellement du certificat casse au changement de DNS.** Le certificat
de `mail.mpstar.ma` est un certbot qui se renouvelle par **webroot** :

```
authenticator = webroot
webroot_map   = mail.mpstar.ma → /var/www/acme
```

Let's Encrypt viendra donc chercher `http://mail.mpstar.ma/.well-known/
acme-challenge/…` — c'est-à-dire, après bascule du `A`, **sur IP2**. Si rien
n'y sert ce chemin, le renouvellement échoue **en silence** et le certificat
meurt sous quatre-vingt-dix jours, emportant le TLS du courrier.

### 9.3 ter — Ce que Stalwart sert vraiment aujourd'hui

Relevé le 23 sept. sur la machine, contre le schéma de la v0.16.19 :

```sh
openssl s_client -connect mail.mpstar.ma:993 -servername mail.mpstar.ma
  subject = CN = rcgen self signed cert      # 465 et 25 : le même
stalwart-cli query Certificate   →  aucun
stalwart-cli query AcmeProvider  →  aucun
stalwart-cli query Domain --fields name,certificateManagement
  mpstar.ma   Manual TLS certificate management
```

**Stalwart n'a aucun certificat, et n'en a jamais eu.** Les trois ports de
courrier servent un auto-signé `rcgen` — donc tout client de messagerie
sérieux avertit, aujourd'hui, avant même qu'on ait déplacé quoi que ce soit.
Ce n'est pas une conséquence du déplacement : c'est l'état courant, et le
journal l'avait déjà croisé sous la forme `tls.no-certificates-available`.

Le `/opt/mail/certs` monté en lecture seule est un **vestige** : une copie du
28 août que le serveur **ne lit pas** — la v0.16 tient sa configuration dans
son magasin, plus dans un fichier. Ce montage donne l'illusion d'un
certificat posé ; il n'en pose aucun.

**Et il est entretenu.** `/etc/letsencrypt/renewal-hooks/deploy/stalwart-certs.sh`
recopie le certificat à chaque renouvellement **puis redémarre le conteneur** :

```sh
install -o 2000 -g 2000 -m 644 "$RENEWED_LINEAGE/fullchain.pem" /opt/mail/certs/fullchain.pem
install -o 2000 -g 2000 -m 640 "$RENEWED_LINEAGE/privkey.pem"   /opt/mail/certs/privkey.pem
docker restart stalwart
```

Soit, tous les soixante jours, **une coupure du serveur de courrier pour
actualiser un fichier sans effet**. C'est un fossile du modèle d'avant la
v0.16, où la configuration vivait sur le disque. Il part à l'étape 6, avec le
reste de la lignée certbot.

> Le défaut du renouvellement n'est donc pas le vrai sujet. Le vrai sujet est
> qu'il n'y a **rien à renouveler**. On ne préserve pas une chaîne, on en
> établit une.

**Ce que le serveur offre déjà**, et qui décide de la voie :

| | relevé |
| --- | --- |
| écouteur `https` | `[::]:443`, TLS implicite — **posé, simplement pas publié** sur l'hôte |
| écouteur sur le port 80 | **aucun** |
| défis ACME connus du schéma | `TlsAlpn01`, `Dns01`, `DnsPersist01`, `Http01` |
| certificat sans SNI | `SystemSettings.defaultCertificateId` |

### 9.3 quater — La voie retenue : TLS-ALPN-01, chez Stalwart

**TLS-ALPN-01 se joue sur le 443**, celui-là même que le conteneur publiera
sur IP2. Conséquences, dans l'ordre où elles comptent :

- **aucun port 80 n'entre dans l'affaire** — ni sur IP1, où nginx le garde
  pour les sept autres hôtes et leur webroot, ni sur IP2, où rien n'a besoin
  d'écouter. Un écouteur de moins à ouvrir, une règle de moins à écrire ;
- **aucun identifiant d'API DNS** à obtenir, ni à garder dans
  `/opt/secrets` — c'est ce que coûtait DNS-01 ;
- **aucun *deploy-hook*** qui recopie des fichiers d'un service à l'autre. Ce
  mécanisme-là a **déjà échoué ici, en silence** : c'est exactement ce
  qu'est `/opt/mail/certs` ;
- Stalwart devient **maître de son propre TLS**, ce qui est l'objet même du
  lot : le sortir du relais, et pas l'y rattacher par un autre fil.

Les deux autres voies sont écartées pour ces raisons, non parce qu'elles ne
marcheraient pas : certbot avec défi servi depuis IP2 rétablit le couplage au
relais que ce lot défait ; DNS-01 ajoute un secret à garder pour résoudre un
problème que le 443 résout sans lui.

**Mais TLS-ALPN-01 demande que Let's Encrypt atteigne `IP2:443`** — donc que
le `A` pointe *déjà* sur IP2. L'ordre du § 9.4 ne tenait pas : il plaçait le
certificat (étape 2) avant la bascule du `A` (étape 5). Le certificat se pose
donc **en deux temps**, et le premier vaut pour lui seul :

| | quand | ce que ça fait |
| --- | --- | --- |
| **2a — armer le certificat existant** : objet `Certificate` recopié du certbot, puis `SystemSettings.defaultCertificateId` | **à l'étape 3**, juste avant la bascule | Stalwart tient un certificat valide **au moment où il devient seul à servir le nom** |
| **2b — passer le domaine en gestion ACME**, défi `TlsAlpn01` | **après** la bascule du `A` | le renouvellement devient autonome et ne dépend plus de personne |

**Pourquoi 2a n'est pas facultatif, et pourquoi ce n'est pas pour le
courrier.** La première raison écrite ici était mauvaise : « ça éteint
l'auto-signé sur 25/465/993 ». C'est vrai et sans urgence — le journal ne
montre **aucune session IMAP ni de soumission** en quatre jours ; personne
n'est gêné par cet auto-signé.

La vraie raison est le socle :

```
JMAP_SERVER_URL=https://mail.mpstar.ma        # le coffre
```

**Le socle authentifie tout le monde contre ce nom.** Après la bascule du `A`,
c'est Stalwart qui le sert, avec son propre TLS. Or TLS-ALPN-01 ne peut
s'exécuter qu'**une fois le `A` posé sur IP2** — Let's Encrypt doit atteindre
`IP2:443`. Il existe donc, par construction, un instant où Stalwart sert le
nom sans avoir encore rien obtenu. S'il n'a pas déjà un certificat valide à
cet instant, la vérification TLS échoue depuis le conteneur azcpge et
**plus personne ne se connecte au socle**, jusqu'à remise du `A` en arrière.

2a est ce filet, et rien d'autre. Il se tend **juste avant le saut** (étape 3),
pas des semaines avant : l'armer tôt ne protège de rien et modifie la
production sans contrepartie.

> **Un certificat ne porte pas d'adresse.** Il porte un nom. `mail.mpstar.ma`
> ne change pas — seule l'adresse derrière lui change. C'est pourquoi celui
> de certbot traverse la bascule sans rien perdre, et pourquoi il n'y a
> jamais eu lieu d'en *demander* un nouveau pour l'occasion.

**État au 23 sept.** : l'objet `Certificate` est créé (`jgak9bdyaeaa`, SAN
`mail.mpstar.ma`, valable jusqu'au 26 nov. 2026) mais **inerte** — ni
`defaultCertificateId`, ni rattachement au domaine. Vérifié après coup : les
trois ports servent toujours l'auto-signé, donc rien n'a changé en
production. Il ne reste qu'à l'armer, à l'étape 3.

### 9.4 Les étapes, dans l'ordre

Chacune est réversible, et aucune ne dépend de la suivante pour tenir.

0. ~~**Épingler nginx sur IP1**~~ — **fait le 23 sept.** (§ 9.3 bis), par
   `restart` et non `reload`. Sans quoi l'étape 3 est impossible. *(root)*
1. ~~**Poser la seconde adresse sur l'interface**~~ — **fait le 23 sept.**
   `84.247.132.33`, posée en **`/32`** : elle est hors du `/17` de la
   première, donc la seule forme qui ne revendique aucun voisinage et ne
   touche à aucune route. Posée d'abord **sans persistance** — un redémarrage
   l'aurait effacée si quelque chose avait mal tourné — puis inscrite au
   netplan une fois éprouvée, et `netplan generate` produit exactement l'état
   courant (aucun `apply`, donc aucun risque de rebond d'interface).
   Joignabilité vérifiée **de l'extérieur** avant d'aller plus loin. *(root)*
2. *(fait, et volontairement inerte)* L'objet `Certificate` est dans le
   magasin. Il ne s'arme qu'à l'étape suivante — voir § 9.3 quater.
3. ~~**Publier le HTTPS du conteneur sur `IP2:443`**~~ — **fait le 23 sept.**,
   sans rien retirer : Stalwart écoute aux deux endroits, et l'ancien chemin
   sert encore.
   **a. Certificat armé dans le même passage.** Contrôles, tous verts :
   `84.247.132.33:443` et les ports 25/465/993 servent `CN=mail.mpstar.ma` ;
   `/jmap/session` rend 200 par le nouveau chemin **et** par l'ancien ;
   depuis l'extérieur, la poignée de main TLS aboutit et ne bute que sur le
   nom (on a joint par l'IP) — preuve que l'adresse est routée jusqu'ici.
4. ~~**Poser les règles dans `DOCKER-USER`**~~ — **fait le 23 sept.**
   `/usr/local/sbin/pare-feu-conteneurs.sh`, rejoué par l'unité systemd
   `pare-feu-conteneurs.service` (`PartOf=docker.service`, donc reposé aussi
   quand Docker redémarre). **Refus par défaut** sur les deux piles : seuls
   25, 465, 993 et le 443 de l'adresse propre sont permis depuis `eth0`.
   `8080` et `3095` étaient déjà sur la boucle locale. *(root)*
5. **Basculer le `A` de `mail.mpstar.ma` vers IP2.** ~~TTL abaissé la
   veille~~ — inutile : relevé le 23 sept. à l'autorité, le TTL vaut déjà
   **300 s**. Le retour arrière prend donc cinq minutes, pas une journée.
   *(Sadik — la zone se gère chez clouder.ma, servie par
   `ns1-4.nameservers.ma`, qui sont quatre noms pour **une seule machine**
   (`89.38.129.136`) : la redondance annoncée n'existe pas.)*
   **b. Passer ensuite le domaine en gestion ACME**, défi `TlsAlpn01` —
   **fait le 23 sept.**, mais **la délivrance n'est pas éprouvée** (voir
   § 9.8). Compte Let's Encrypt `acct/3781506036`, domaine en gestion
   automatique, SAN restreint à `mail.mpstar.ma`.
   **Échéance dure** : le certificat importé en 2a expire le **26 nov. 2026**,
   et certbot cesse de le renouveler dès cette bascule (son défi *webroot*
   part sur IP1). L'ACME de Stalwart doit être délivrant avant cette date,
   sans quoi le TLS du courrier tombe.
6. **Retirer le vhost du relais** une fois le trafic confirmé ailleurs, et
   **le filtre de sondes avec lui** — il n'a plus d'objet une fois que
   Stalwart voit les vraies adresses (§ 4).
7. **Éprouver ce que les trois incidents n'ont jamais permis d'éprouver** :
   une sonde volontaire depuis une adresse connue doit faire bannir **cette
   adresse**, et le webmail rester debout. C'est le lot 2 du § 5, qui n'avait
   « pas pu se faire ».

### 9.5 Le retour arrière

À chaque étape : remettre le `A` sur IP1 et réactiver le vhost. Le relais
reste en place jusqu'à l'étape 6, donc le chemin d'avant fonctionne tant
qu'on ne l'a pas retiré. **Ne pas supprimer le vhost avant d'avoir éprouvé
l'étape 7** — c'est lui, le retour arrière.

### 9.6 Ce qui demande `root`

Sadik a ouvert `sudo` **pour cette pose système, et pour elle seule** : le
retour au développement applicatif la referme (`AGENTS.md`, « L'utilisateur
deploy »). Tout ce qui suit s'exécute donc dans ce lot, et rien au-delà :

- épingler les `listen` de nginx sur IP1 (étape 0) ;
- poser l'adresse sur `eth0` et la rendre persistante (étape 1) ;
- les règles `DOCKER-USER` (étape 4) ;
- le retrait du vhost (étape 6).

Hors `root`, sous `deploy` : la publication du port (étape 3) et tout ce qui
passe par `stalwart-cli` (étapes 2a et 2b).

### 9.7 Ce qui reste ouvert

- **Retirer la lignée certbot de `mail.mpstar.ma`** une fois l'ACME de
  Stalwart délivrant (après 2b), **et le hook `stalwart-certs.sh` avec elle** —
  sans quoi il continue de redémarrer le serveur de courrier tous les soixante
  jours pour recopier un fichier sans effet. La laisser, c'est garder un
  renouvellement qui échouera en silence — le défaut même qu'on répare. Elle
  ne se retire qu'**après** avoir constaté une délivrance par Stalwart, jamais
  avant.
- **Le ménage des vhosts, à l'étape 6 — et ce qui n'en relève pas.** Relevé
  le 23 sept. en relisant la zone :

  | | état | sort |
  | --- | --- | --- |
  | `sis.`, `pim.`, `lms.` | **aucun enregistrement DNS** ; les vhosts ne servent rien | à retirer avec celui de `mail.` |
  | `login.` | résout, amont mort depuis le gel du 9 sept. → **502** | à trancher (Sadik) |
  | `tex.` | résout, amont mort → **502** | **à garder** |

  **`tex.mpstar.ma` revient** (Sadik, 23 sept.) : le service sera remonté plus
  tard, **autonome et portant sa propre authentification** — il ne dépendra
  donc ni du socle ni de Stalwart pour entrer. Son nom et son vhost restent en
  place ; ce n'est pas un reste de la pile gelée mais un chantier à venir.
  En attendant, il rend un 502 visible de tous : à couvrir par une réponse
  neutre si l'attente se prolonge.
- **Les ports de courrier sont publiés sur `0.0.0.0`, donc aussi sur IP2.**
  Le § 9.2 dit « le courrier reste où il est » ; dans les faits, 25, 465 et
  993 répondent désormais aux deux adresses. Sans danger — c'est le même
  serveur — mais contraire à ce que le plan annonce, et la réputation se
  construit sur l'adresse *émettrice*, qui elle ne bouge pas. À trancher avec
  le sort du 587 : les deux se règlent d'une seule édition du compose, donc
  d'une seule recréation de conteneur. Ne pas en faire deux coupures.
- **Les règles de pare-feu ne survivent pas à un redémarrage.** L'étape 4
  pose des règles dans `DOCKER-USER` ; `iptables` seul les perd au reboot. Il
  faut donc décider *où* elles vivent (`iptables-persistent`, une unité
  systemd, un script au démarrage) avant de les écrire, sans quoi la
  protection disparaît au premier redémarrage sans que personne le voie.
- **`systemctl reload nginx` rend `0` même quand le rechargement échoue.**
  Le hook `reload-nginx.sh` de certbot en dépend : si une configuration
  invalide s'y glisse, le renouvellement se déclarera réussi et nginx servira
  l'ancien certificat jusqu'à expiration. Hors périmètre de ce lot, mais à ne
  pas perdre.
- **Le port 587 est publié sur rien.** Le compose expose `587:587`, et aucun
  écouteur ne s'y trouve : `NetworkListener` connaît `smtp` (25),
  `submissions` (465), mais pas de soumission STARTTLS. Vérifié de
  l'extérieur — connexion refusée. À trancher au passage : ouvrir l'écouteur,
  ou retirer la publication. Ne pas laisser un port ouvert qui ne mène
  nulle part.
- **`pop3s` (995) et `sieve` (4190) écoutent sans être publiés** — l'inverse
  du précédent, et sans danger. Noté pour que le prochain relevé ne le
  reprenne pas pour une anomalie.

### 9.8 La délivrance ACME — éprouvée le 23 sept.

**L'état posé.** Le domaine est en gestion automatique, fournisseur Let's
Encrypt (`acct/3781506036`), défi `TlsAlpn01`, seuil `R12` — renouvellement dû
le **12 octobre**, pour un certificat qui expire le 26 novembre.

**Ce qui est déjà prouvé.** Le journal montre, pour `mail.mpstar.ma` :

```
acme.auth-start        hostname = "mail.mpstar.ma", type = "tls-alpn-01"
acme.tls-alpn-received listenerId = "https"
acme.auth-pending      hostname = "mail.mpstar.ma"
```

Let's Encrypt a donc bien atteint `IP2:443`, Stalwart a répondu au défi, et
**aucune erreur n'a porté sur ce nom**. La commande n'a échoué que sur quatre
noms que Stalwart ajoute d'office — `autoconfig`, `autodiscover`, `mta-sts`,
`ua-auto-config` — dont **aucun n'existe en DNS**, chacun rendant `NXDOMAIN`.
Une seule autorisation invalide fait tomber la commande entière ; d'où la
restriction du SAN au seul nom qui existe.

**Ce qui a fini par le prouver.** Sadik a posé
`autoconfig.mpstar.ma → 84.247.132.33`. Le certificat en place ne couvrant pas
ce nom, le renouvellement devenait exigible sur-le-champ :

```
acme.auth-valid      hostname = "autoconfig.mpstar.ma"
acme.order-completed hostname = ["autoconfig.mpstar.ma", "mail.mpstar.ma"]
                     validFrom = 2026-09-23  validTo = 2026-12-22
                     nextRetry = 2026-11-07
```

**Stalwart obtient et sert désormais son certificat sans personne.** Vérifié
sur les cinq chemins : HTTPS des deux noms, 993, 465, et le port 25 qui ne
présente aucun SNI.

**Le déclencheur n'est ni le seuil, ni la liste des noms.** Trois essais pour
l'établir :

| ce qu'on change | ce qui se passe |
| --- | --- |
| `renewBefore` du fournisseur | rien — et le seuil ne sait qu'**avancer vers l'expiration**, jamais la devancer |
| la liste des noms (`subjectAlternativeNames`) | rien — aucune tâche n'est créée |
| **le *type* de gestion** (`Manual` ⇄ `Automatic`) | **une commande part** |

Réécrire une valeur identique ne compte pas non plus : sans changement réel,
aucun événement, donc aucune tâche. C'est ce qui a fait croire deux fois que
le mécanisme ne répondait pas.

**Stalwart ajoute quatre noms de lui-même** — `autoconfig`, `autodiscover`,
`mta-sts`, `ua-auto-config` — et **une seule autorisation invalide fait tomber
la commande entière**. Tant que ces noms n'existent pas en DNS, le SAN doit
être restreint explicitement, sinon aucune délivrance n'aboutit jamais.

**`defaultCertificateId` a été vidé.** Il désignait le certificat importé, qui
expire le 26 nov. et que plus personne ne renouvelle : une référence qui
serait devenue un piège silencieux. Vérifié qu'il n'en faut pas — le port 25,
sans SNI, sert le certificat géré du domaine.

**L'échéance du 26 novembre n'existe plus.** Le certificat courant court
jusqu'au 22 décembre et se renouvelle seul le 7 novembre.

### 9.9 Ce qui reste

- **Constater le renouvellement du 7 novembre.** C'est la seule chose qu'on ne
  peut pas éprouver d'avance : on sait que Stalwart sait *délivrer*, pas
  encore qu'il sait *se renouveler seul*. Point ouvert : l'objet certificat
  est-il mis à jour en place ou remplacé par un nouvel identifiant.
- **Puis seulement, faire le ménage** — le certificat importé
  (`jgcxix07aaqa`), la lignée certbot de `mail.mpstar.ma`, et le hook
  `stalwart-certs.sh` qui redémarre le serveur tous les soixante jours pour
  recopier un fichier sans effet. **Rien de tout cela ne se retire avant
  d'avoir vu un renouvellement automatique réussir.**
- Les étapes 4, 6 et 7 du § 9.4, et les deux arbitrages du § 9.7.

### 9.10 Ce que la bascule a emporté : la correspondance inverse, puis SPF

**Constaté en vrai le 23 sept. à 14:56**, sur la première invitation envoyée
depuis la bascule — rejetée par Gmail :

```
550 5.7.25 [169.58.239.245] The IP address sending this message does not have
a PTR record setup, or the corresponding forward DNS entry does not match
the sending IP.
```

**L'aller-retour ne boucle plus, et sur aucune des deux adresses :**

| | PTR | ce nom résout en | boucle ? |
| --- | --- | --- | --- |
| `169.58.239.245` (émettrice) | `mail.mpstar.ma` | `84.247.132.33` | **non** |
| `84.247.132.33` | `vmi2762057.contaboserver.net` | *rien* | **non** |

Le PTR de l'adresse émettrice était juste et l'est resté ; c'est le **nom**
qui a bougé sous lui. Gmail exige que `PTR(ip)` rende un nom dont le `A`
contienne cette même adresse, et refuse tout le reste. **Tout le courrier
sortant vers Gmail est donc rejeté depuis la bascule**, et vers beaucoup
d'autres qui appliquent la même règle.

> C'est plus grave que SPF, et ça vient avant : un message rejeté à la porte
> n'arrive jamais jusqu'à la question de son authentification.

**Deux corrections possibles, et elles demandent toutes deux Sadik** (le PTR
se pose chez l'hébergeur, pas ici) :

| | ce qu'il faut faire | ce que ça coûte |
| --- | --- | --- |
| **B — porter l'émission sur la seconde adresse** *(recommandé)* | PTR de `84.247.132.33` → `mail.mpstar.ma` chez Contabo, puis `sourceIps` côté Stalwart | **un seul changement externe**. SPF passe alors sans retouche (`mx` désigne déjà cette adresse), et `defaultHostname` est déjà le bon. Le service courrier tient sur une seule adresse, celle que le `MX` désigne |
| **A — garder l'émission sur la première** | un `A` neuf `smtp.mpstar.ma → 169.58.239.245`, le PTR de cette adresse vers ce nom, `ip4:169.58.239.245` ajouté au SPF, et `defaultHostname` mis à `smtp.mpstar.ma` | quatre changements coordonnés, mais garde l'adresse émettrice historique |

La réputation que le § 9.2 voulait protéger ne joue plus comme argument pour
A : **aucune des deux adresses ne délivre aujourd'hui**, il n'y a donc rien à
préserver en restant sur la première.

### 9.10 bis — SPF, qui vient ensuite

**Le § 9.2 affirmait « le courrier reste où il est ». C'est faux pour le
courrier entrant**, et il fallait le voir avant d'écrire une règle de
pare-feu :

```
MX de mpstar.ma  →  mail.mpstar.ma  →  84.247.132.33
```

Le `MX` désigne un **nom**, pas une adresse. Le nom a bougé, donc le courrier
entrant arrive désormais sur la seconde adresse. Ce qui reste sur la première,
c'est l'**émission** : la machine sort par sa route par défaut, donc par
`169.58.239.245`, dont le PTR dit bien `mail.mpstar.ma`.

**Et c'est là que ça casse.** L'enregistrement SPF du domaine dit :

```
v=spf1 mx -all
```

`mx` autorise les adresses des `MX` — c'est-à-dire, depuis la bascule,
**`84.247.132.33` et elle seule**. Or la machine émet depuis
`169.58.239.245`. Tout courrier sortant échoue donc SPF, et `-all` est un
échec **dur**.

| | avant la bascule | maintenant |
| --- | --- | --- |
| `mx` se résout en | `169.58.239.245` | `84.247.132.33` |
| la machine émet depuis | `169.58.239.245` | `169.58.239.245` |
| SPF | **passe** | **échoue** |

**Ce qui limite les dégâts** : DKIM est publié et signe (`v1-rsa-20260909`,
`v1-ed25519-20260909`), et DMARC est en `p=none`. L'alignement DMARC tient
donc par DKIM. Mais beaucoup de destinataires pèsent SPF pour lui-même, et un
`-all` qui échoue pousse vers l'indésirable.

**La correction, et pourquoi celle-là.** Émettre depuis la seconde adresse
ferait passer SPF — mais son PTR est `vmi2762057.contaboserver.net`, donc sans
correspondance inverse avec le nom : c'est pire. On garde l'émission sur la
première adresse, avec son PTR correct et sa réputation, et **on l'ajoute au
SPF** :

```
v=spf1 mx ip4:169.58.239.245 -all
```

*(Sadik — enregistrement TXT de `mpstar.ma`.)* `mx` est conservé : il couvre
la seconde adresse si l'émission devait y passer un jour.


## 10. Clôture — 23 septembre 2026

**Le chantier ne livrait pas une fonction : il retirait une cause.** Elle est
retirée.

Stalwart ne voyait jamais l'adresse de ses visiteurs : entre lui et Internet
il y avait nginx, et ce qu'il bannissait était la porte. Trois pannes en huit
jours, chacune fermant le service pour tout le monde pendant que le scanneur
continuait. Deux tentatives de correction par la configuration ont échoué —
la seconde a causé la panne la plus longue.

**Ce qui a marché est ce que le § 8 nommait sans pouvoir le faire** : sortir
le courrier de derrière le relais, en lui donnant une adresse à lui.

### Ce qui est en place

| | |
| --- | --- |
| `mail.mpstar.ma` | servi par Stalwart seul, sur `84.247.132.33` |
| certificat | obtenu et renouvelé par Stalwart (ACME, TLS-ALPN-01), plus aucun relais |
| nginx | épinglé sur la première adresse ; son vhost `mail.` a disparu |
| pare-feu | refus par défaut dans `DOCKER-USER`, rejoué par systemd |
| `useXForwarded` | **fermé** — exposé en direct, il laissait usurper l'adresse d'un tiers |

### La preuve, et elle n'est pas simulée

Trois sondes réelles bannies depuis la bascule, chacune **sur sa propre
adresse** (`87.192.41.15`, `213.209.159.175`, `66.132.172.140`), aucune
adresse interne touchée, et le service debout pendant. C'est l'épreuve du lot
2, que les trois pannes rendaient impossible.

### Ce que ce chantier a appris, au-delà de lui

- **Déplacer un nom déplace tout ce qui le désigne** : le `MX`, SPF, et le
  PTR — qui pointe un nom, pas une adresse. Les trois ont cassé tour à tour,
  et le dernier a rejeté du courrier avant qu'on le voie.
- **Une commande qui réussit n'a pas forcément agi** : `systemctl reload
  nginx` rend `0` sur un rechargement refusé, et l'API d'invitation rend
  « invitée » sur un courrier mis en file, pas remis.
- **Une règle de pare-feu ne se vérifie que par son compteur** : ni depuis la
  machine qu'elle protège, ni par une sonde dont on ne maîtrise pas le cache.
- **Un fork hérite des raisons autant que du code**, et elles périment sans
  prévenir — la garde de session de Bulwark en est l'exemple, corrigée au
  chantier 0.02.1 le même jour.

### Ce qui reste, et où c'est suivi

| | qui | quand |
| --- | --- | --- |
| constater le renouvellement ACME automatique, puis retirer le certificat importé, la lignée certbot de `mail.` et son hook | agent | **7 nov. 2026** |
| retirer l'enregistrement `A` de `login.mpstar.ma` | Sadik | quand il veut |
| remonter le TTL de `mail.mpstar.ma` à 3600 | Sadik | une semaine après la bascule |
| `DMARC p=quarantine`, après lecture des rapports `rua` | Sadik | plus tard |
| les ports de courrier publiés sur `0.0.0.0`, et le 587 ouvert sur rien | agent | § 9.7, une seule recréation |
| `tex.mpstar.ma` rend un 502 en attendant son retour | Sadik | § 9.7 |

**Le chantier est clos.** Ce qui précède ne le rouvre pas : ce sont des suites
datées, chacune sans effet sur la cause retirée.
