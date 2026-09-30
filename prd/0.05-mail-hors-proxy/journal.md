# 0.05 — journal

**Constat (ouverture, 20 sept.) — troisième occurrence en huit jours.**
`172.22.0.1`, passerelle du réseau `annuaire`, bannie à 08h49 UTC pour
`portScanning`, sans expiration. Diagnostic en deux commandes, repris des
rapports précédents : `curl` depuis l'hôte rend `000`, `docker exec … curl`
depuis le conteneur rend `200`. Le serveur va bien, le chemin est coupé.

**Contradiction — le levier actionné deux fois n'est pas celui qu'il faut.**
`x:SystemSettings.proxyTrustedNetworks` est décrit par le schéma de la version
posée comme *« Enable **proxy protocol** for connections from these
networks »*. Ce n'est pas la confiance au `X-Forwarded-For` : c'est
l'activation du protocole PROXY. Posé globalement, il fait attendre un en-tête
PROXY sur tous les écouteurs, HTTP compris, que nginx n'envoie jamais → `invalid
proxy header` → 502 partout. Cause directe de la seconde panne du 12 sept.,
et elle rend superflue l'hypothèse du fragment écrasant `services`.

**Le bon champ : `x:Http.useXForwarded`** — *« Specifies whether to use the
Forwarded or X-Forwarded-For header to determine the client's IP address »*.
Objet différent (`x:Http`, singleton, huit propriétés), jamais écrit :
`x:Http/get` rend `list: []`, donc valeur au défaut.

**Constat — nginx envoie déjà l'en-tête.**
`/etc/nginx/snippets/proxy-common.conf` porte
`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for`, inclus par le
vhost `mail.mpstar.ma`. Rien à faire côté relais.

**Sources** : discussions 2806 et 343 du dépôt amont, et la page
*Reverse proxy* de la documentation de l'éditeur. La 343 décrit mot pour mot le
502 `invalid proxy header` obtenu en posant le réglage global, et conclut sur
la séparation : protocole PROXY par écouteur pour le courrier,
`use-x-forwarded` pour le HTTP.

**Piège relevé pour le lot 1** — le schéma porte un événement
`http.x-forwarded-missing` : *« le serveur est configuré pour faire confiance à
un relais mais l'en-tête était absent ; l'adresse du client ne peut pas être
déterminée »*. Une requête atteignant `8080` sans passer par nginx tomberait
dans ce cas. Le port n'est publié que sur `127.0.0.1`, donc seul l'hôte le
peut — à vérifier néanmoins après la pose.

**Contradiction — attribution fausse de l'agent, corrigée.** L'agent a écrit
« c'est de mon fait » avant de lire l'horodatage : 08h49 UTC, alors que ses
appels JMAP sont antérieurs de plusieurs heures et postérieurs de trois. Se
désigner coupable sans lire l'horloge arrête la recherche aussi sûrement
qu'accuser à tort.

**Bloqué (20 sept.)** — la levée du bannissement, préparée en une commande
(`x:BlockedIp/delete` puis action `ReloadBlockedIps`, exécutée dans le
conteneur), a été **refusée par l'outil d'exécution** au motif d'écriture
distante. Commande passée à Sadik. Le service est resté coupé pendant ce
temps.

---

## Exécution, 20 sept.

**Lot 1 — posé.** `x:Http.useXForwarded = true`, écrit depuis un instantané
complet (8 propriétés, une seule valeur changée) : relecture après coup, 8 → 8,
rien d'effacé. Le mode d'échec du 12 sept. — un fragment remplaçant l'objet —
ne peut pas se reproduire par cette méthode. Service vérifié après écriture.
Instantané de retour arrière : `snapshot Http`.

**Lot 2 — l'épreuve infirme l'attente, et c'est le résultat le plus
important.** `useXForwarded` **ne corrige pas l'attribution des
bannissements**. Le journal du serveur le montre sans ambiguïté : des
authentifications passées par nginx depuis `127.0.0.1` sont notées
`remoteIp = 172.22.0.1`.

Cause, documentée en amont (discussion 2806, v0.15 ; issue 2121, v0.13 ; même
comportement ici en v0.16.19) : **le repère de trace est créé à l'acceptation
de la connexion TCP, avant que le traitement HTTP ne lise l'en-tête.** Les
événements d'authentification — donc la défense anti-force-brute — voient
toujours le pair TCP.

La solution recommandée en amont est le **protocole PROXY sur un écouteur en
passe-through TLS**, ce qui suppose que Stalwart porte les certificats. Or il
n'en a aucun : `WARN No TLS certificates available (total = 0)`. Voie fermée
à ce stade, et **constat à traiter par ailleurs** — c'est un défaut distinct.

Tentative de provoquer un bannissement par HTTP : 35 sondes `/drupal` (chemin
présent dans `scanBanPaths`, absent du filtre nginx) — **aucun bannissement**.
Le seuil est de 30 par jour, non immédiat comme le rapport du 13 le supposait ;
et `redirectRoot = /account` renvoie 302 avant, semble-t-il, toute
qualification de sonde. L'attribution n'a donc **pas pu être éprouvée** : à
refaire si l'occasion se présente.

**Lot 4 — posé, et il devient le vrai correctif.** Les quatre durées de
bannissement étaient nulles, c'est-à-dire **définitives**. Désormais : sonde
1 h, authentification / abus / flânerie 1 j. Une récidive coûte une heure, non
une nuit. `scanBanPaths` laissé intact, faute de preuve qu'il nuise plus qu'il
ne protège.

**Lot 3 — posé.** `scripts/veiller-sur-stalwart.sh`, crontab d'`ubuntu`,
toutes les cinq minutes. Il ne teste qu'une chose — dehors muet **et** dedans
vivant, la signature des trois rapports — et ne répare qu'une chose : les
bannissements d'adresses privées. Les adresses publiques sont le travail
légitime du serveur et ne sont jamais touchées. Branches éprouvées à blanc.

**Constat — Stalwart ne journalisait rien.** Le traceur était actif et pointait
`/var/log/stalwart`, **dossier inexistant dans l'image** : rien n'était écrit,
sans le moindre avertissement. Trois pannes ont dû être reconstituées depuis
les journaux de nginx faute de journal serveur. Chemin corrigé vers
`/var/lib/stalwart/journal`, qui est le volume persistant et appartient à
l'utilisateur du conteneur — donc sans `root` et sans toucher au compose.
Vérifié : 78 lignes écrites, rotation quotidienne.

**Chemin écarté — journaliser sur la sortie standard** (traceur `Stdout`, lu
par `docker logs`). Posé puis retiré à la demande de Sadik : « une vraie
journalisation, sans passer par des intermédiaires ». Le pilote de journal de
Docker en est un.

**Redémarrage du conteneur** — nécessaire, le traceur n'étant relu qu'au
démarrage. Six secondes de coupure. C'était aussi l'épreuve du 12 sept., où le
serveur n'était pas reparti : il est reparti, et `SystemSettings.services` est
resté à 8. Instantané pris avant.

**Précision (Sadik, 20 sept.) — « as-tu renoncé au XForward ? »** Non :
`useXForwarded` reste posé. Ce qui est établi est plus étroit que « il ne
marche pas » — il ne corrige **pas l'attribution des bannissements**, et c'est
tout ce que l'observation permet d'affirmer.

**Quatre tentatives pour savoir s'il est honoré ailleurs dans la couche HTTP,
et aucune n'a pu répondre.** À ne pas refaire à l'identique :

1. *limite de débit anonyme sur `/`* — 300 requêtes en 2 s, aucun 429. La
   limite (100/min) ne s'engage pas sur une redirection ;
2. *idem sur `/jmap/session`* — 400 requêtes, aucun 429 non plus. Le compteur
   ne s'applique pas à ce chemin ;
3. *expression `allowedEndpoints` en carte* `{"cond": "403"}` — refusée,
   `invalidPatch / Invalid key`. `match` est une **liste d'objets**
   `x:ExpressionMatch` (`if` / `then`), pas une carte ;
4. *idem en liste* `[{"if": "remote_ip = '…'", "then": "403"}]` — refusée,
   `Invalid value`. La syntaxe de la condition reste à trouver.

Le serveur a **refusé sans rien modifier** à chaque fois : état relu après
coup, aucun écart. C'est la bonne propriété d'une validation en amont, et elle
rend cette voie sûre à explorer.

**Ce qui reste su** : la correction d'attribution passe par le protocole PROXY
à l'acceptation de connexion (discussion amont 2806), donc par un écouteur en
passe-through TLS, donc par des certificats que Stalwart **n'a pas**
(`tls.no-certificates-available, total = 0`). C'est le prochain verrou, et
c'est un défaut distinct découvert grâce au journal qu'on vient d'allumer.

## 23 septembre 2026 — le certificat, et la portée de `root`

**Question à Sadik — par où `mail.mpstar.ma` obtient-il son certificat une
fois sur IP2 ?** Trois voies proposées (ACME chez Stalwart, certbot avec défi
servi depuis IP2, défi DNS-01). Réponse : « ça me dépasse, je m'en remets à
toi ». Le choix est donc le mien, et il est motivé au § 9.3 quater : **ACME
dans Stalwart, défi TLS-ALPN-01**.

**Question à Sadik — jusqu'où va l'accès `root` ?** `AGENTS.md` dit qu'aucune
tâche ne passe par `sudo` et que la pose système est la sienne. Réponse :
« uniquement pour la configuration système à venir. Une fois retourné dans le
dev app, le recours à root n'offre plus rien et augmente les risques ». La
règle est donc amendée en exception bornée, pas levée.

**Contradiction — le plan parlait de préserver un renouvellement ; il n'y a
rien à renouveler.** Le § 9.3 bis, écrit la veille, s'inquiétait de voir le
défi *webroot* de certbot partir sur IP2 après la bascule du `A`. Le relevé
fait mentir la prémisse : `query Certificate` et `query AcmeProvider` rendent
**zéro**, le domaine est en gestion `Manual`, et les ports 25, 465 et 993
servent tous un auto-signé `rcgen` — vérifié à l'`openssl s_client`. Le
certificat valide de `mail.mpstar.ma` n'a jamais été celui de Stalwart :
c'est celui que nginx présente sur le seul HTTPS.

Le `/opt/mail/certs` monté en lecture seule entretenait l'illusion : une copie
figée au 28 août, que la v0.16 ne lit pas — sa configuration vit dans son
magasin, plus dans un fichier. Un montage qui a l'air de poser un certificat
et n'en pose aucun est pire que pas de montage du tout ; il fait passer la
vérification.

Conséquence sur l'ordre des étapes : TLS-ALPN-01 exige que Let's Encrypt
atteigne `IP2:443`, donc que le `A` pointe **déjà** sur IP2 — or le plan
plaçait le certificat *avant* la bascule. L'étape 2 se coupe en deux : 2a
importe le certificat existant tout de suite (et répare l'auto-signé pour
lui-même), 2b passe à l'ACME après la bascule.

**Chemins écartés, et pourquoi.**

1. *certbot, défi servi depuis IP2 + deploy-hook recopiant dans Stalwart* —
   rétablit par un autre fil le couplage au relais que ce lot défait. Surtout :
   ce mécanisme de recopie **a déjà échoué ici, en silence**. `/opt/mail/certs`
   *est* ce chemin-là, quatre semaines plus tard.
2. *DNS-01* — ajoute un identifiant d'API à obtenir et à garder dans
   `/opt/secrets`, pour résoudre un problème que le 443 résout sans lui.
   À reconsidérer si TLS-ALPN-01 se dérobe : le schéma le connaît
   (`Dns01`, `DnsPersist01`), la voie reste ouverte.
3. *HTTP-01 chez Stalwart* — la voie « a » d'hier. Écartée après relevé :
   aucun écouteur n'existe sur le port 80, il faudrait en créer un et le
   publier, là où l'écouteur `https` sur `[::]:443` est **déjà posé** et
   attend seulement d'être publié.

**Découverte au passage — le port 587 est publié sur rien.** Le compose
expose `587:587` ; `NetworkListener` n'en connaît pas. Connexion refusée
depuis l'extérieur. Porté au § 9.7.

**Question de Sadik — « le certificat déjà ? Avant de passer Stalwart en IP
propre et de lui associer mail.mpstar.ma sur le DNS ? »** Posée en voyant
l'étape 2a s'exécuter. Deux choses derrière, et les deux méritaient réponse.

*Le malentendu* : « demander un certificat ». Aucun n'a été demandé — celui de
certbot a été **recopié** dans le magasin de Stalwart, sans qu'aucune autorité
soit contactée. Et un certificat ne porte pas d'adresse IP, il porte un nom :
`mail.mpstar.ma` ne change pas, seule l'adresse derrière lui change. C'est
pourquoi il traverse la bascule intact.

*L'objection, elle, était fondée* : le faire maintenant ne servait à rien.

**Contradiction — la justification écrite pour 2a était la mauvaise.** Le plan
disait « ça éteint l'auto-signé sur 25/465/993 ». Le journal du serveur le
dément comme urgence : sur quatre jours, 42 `smtp.ehlo` et **aucune session
IMAP ni de soumission**. Personne n'est gêné par cet auto-signé aujourd'hui.

La vraie raison est le socle : `JMAP_SERVER_URL=https://mail.mpstar.ma`
authentifie tout le monde contre ce nom. TLS-ALPN-01 exigeant que Let's
Encrypt atteigne `IP2:443`, il existe par construction un instant où Stalwart
sert le nom sans rien avoir obtenu — et sans certificat valide en poche à cet
instant, **plus personne n'entre dans le socle**. 2a est ce filet-là. Il se
tend donc à l'étape 3, juste avant le saut, et non des semaines avant :
l'armer tôt ne protège de rien et touche la production pour rien.

*Fait sans être demandé* : l'objet a été créé avant que Sadik ait vu le plan
révisé. Il est laissé **inerte** — ni `defaultCertificateId`, ni rattachement
au domaine — et vérifié tel : les trois ports servent toujours `rcgen`, donc
rien n'a bougé en production. Ce qui est acquis au passage est la forme du
payload, établie sur un jetable détruit ensuite :
`certificate = {"@type":"Text","value": …}`, `privateKey =
{"@type":"Text","secret": …}` — `value` y est refusé, et c'est le seul point
que la documentation ne donnait pas.

## 23 septembre 2026 — l'étape 0, et une barrière qui ne barre pas

**Chemin écarté — espérer que Docker puisse publier `IP2:443` sous le joker
de nginx.** L'idée valait d'être essayée : elle supprimait l'étape la plus
risquée du lot. `SO_REUSEADDR` autorise, dans certains cas, un `bind`
spécifique sous un `bind` joker. Éprouvé sur un jetable avant d'y croire —
socket joker puis socket spécifique sur un port inutilisé, dans les deux
configurations de `SO_REUSEADDR` :

```
joker SO_REUSEADDR=True  -> bind specifique REFUSE (Address already in use)
joker SO_REUSEADDR=False -> bind specifique REFUSE (Address already in use)
```

Le noyau refuse. L'épinglage de nginx reste obligatoire, et l'étape 0 tient.
Vérifié aussi qu'il le faut vraiment : `EnableUserlandProxy: true`, donc
Docker ouvre de vraies sockets (`docker-proxy` visible dans `ss`) et ne se
contente pas d'un DNAT qui aurait contourné la question.

**Contradiction — `systemctl reload nginx` rend `0` quand le rechargement
échoue.** L'épinglage posé, le rechargement a rendu un succès et **rien n'a
changé** : mêmes workers, mêmes sockets `0.0.0.0`. Le journal d'erreurs dit
pourquoi :

```
[emerg] bind() to 169.58.239.245:443 failed (98: Address already in use)
[emerg] still could not bind()
```

nginx ne peut pas lier l'adresse précise tant que **ses propres** sockets
joker tiennent le port — la règle du noyau qu'on venait d'éprouver, appliquée
à nginx se rechargeant contre lui-même. Le serveur s'est bien conduit :
configuration refusée, anciens workers gardés, aucune coupure. Mais
`nginx -s reload` n'envoie qu'un signal et sort victorieux sans savoir ce que
le maître en fait, et `systemd` le croit. Même famille de défaut que les
gates de `bascule.sh` en février : **une commande qui réussit sans avoir
rien fait**.

Conséquence : l'épinglage demande `restart`. Fait, après `nginx -t` et
sauvegarde dans `/root/sauvegardes/nginx-20260923-032613`. Les trois hôtes
vivants répondent ; les quatre en 502 l'étaient déjà — aucun amont n'écoute
(`sis` 3020, `pim` 3090, `login` 9000, `tex` 3100), ce sont les hôtes de la
pile gelée le 9 sept.

**Ne jamais laisser la configuration sur disque diverger de celle qui
tourne.** Entre l'échec du rechargement et le redémarrage, l'épinglage était
écrit mais inactif — état où un `reboot` ou une mise à jour de paquet
l'aurait appliqué sans témoin. On termine, ou on revient en arrière.

**Correction — j'ai écrit hier que `/opt/mail/certs` était « une copie que
rien ne met à jour ». C'est faux.** Un hook existe :
`/etc/letsencrypt/renewal-hooks/deploy/stalwart-certs.sh`, qui recopie le
certificat **et redémarre le conteneur** à chaque renouvellement. Ce qui
reste vrai est plus sévère : Stalwart ne lit pas ces fichiers, donc ce hook
coupe le serveur de courrier tous les soixante jours pour actualiser un
fichier sans effet. Fossile du modèle d'avant la v0.16, où la configuration
vivait sur le disque. Porté au § 9.7 : il part avec la lignée certbot.

## 23 septembre 2026 — l'adresse, le certificat, le nouveau chemin

**Réponse de Sadik — l'adresse est `84.247.132.33`**, et le `A` de
`mail.mpstar.ma` n'est pas encore basculé. Elle est **hors du `/17`** de la
première : posée en `/32`, la seule forme qui ne revendique aucun voisinage
et ne modifie aucune route. Posée d'abord sans persistance, inscrite au
netplan seulement une fois éprouvée.

**Joignabilité établie avant d'aller plus loin, et par l'extérieur.** Une
sonde jetable sur `IP2:80`, interrogée depuis Internet : `ECONNREFUSED`,
**pas** un délai d'attente. Un refus veut dire que le paquet a atteint la
machine et s'est fait renvoyer — donc que le fournisseur route bien l'adresse
jusqu'ici. Une adresse non routée aurait expiré en silence, et on aurait pu
construire longtemps sur du vide. Sonde détruite, port recompté.

**Contradiction — `SystemSettings` n'avait jamais été initialisé.** Poser le
certificat par défaut a été refusé :

```
defaultHostname: required
defaultDomainId: required
```

Le singleton portait `defaultHostname` **vide** et
`defaultDomainId = p333333333333`, **un identifiant qui n'existe pas** — le
domaine réel est `b`. Le serveur tourne donc depuis août avec une référence
morte à son propre domaine par défaut. Réparer les deux n'était pas un choix :
la validation porte sur l'objet entier, on ne pouvait pas poser le certificat
sans eux. Posé `defaultHostname = mail.mpstar.ma` (la valeur que le conteneur
portait déjà en `hostname`) et `defaultDomainId = b`.

> À surveiller : `defaultDomainId` est décrit comme « domaine par défaut pour
> l'authentification ». Il se peut qu'un identifiant nu (`admin`) soit
> désormais accepté là où il rendait 401 — c'est un assouplissement, pas une
> brèche (le mot de passe reste exigé), mais `AGENTS.md` affirme le contraire
> et devra être revérifié.

**Le certificat ne se prend pas à chaud.** Une fois armé, les trois ports
servaient encore l'auto-signé. Ce n'est pas un redémarrage qu'il faut, mais
une action : `create Action/ReloadTlsCertificates`. Après quoi 25, 465 et 993
servent `CN=mail.mpstar.ma`. **Le défaut vivant depuis août est réparé sans
une seconde de coupure** — et l'objet `Action` est la bonne porte pour tout
rechargement, à préférer au `docker restart` que fait le hook de certbot.

**Chemin écarté — recréer le conteneur pour appliquer le certificat.**
C'était le réflexe, et le hook `stalwart-certs.sh` en fait la démonstration
permanente. `ReloadTlsCertificates` fait la même chose sans coupure.

**Publication du 443 sur IP2** : une édition du compose, une recréation de
conteneur (six secondes, conteneur sain). Les deux chemins servent —
`/jmap/session` rend 200 par IP2 comme par nginx. De l'extérieur, la poignée
de main TLS aboutit et ne bute que sur le nom, puisqu'on joint par l'IP.

**Relevé au passage, porté au § 9.7** : 25, 465 et 993 sont publiés sur
`0.0.0.0` et répondent donc aussi sur IP2, alors que le § 9.2 annonce que le
courrier ne bouge pas. Sans danger, mais à régler en même temps que le 587 —
une seule édition du compose, une seule coupure.

*Vérifié dans la foulée* : `admin` nu rend toujours **401**, `admin@mpstar.ma`
rend **200**. `defaultDomainId` n'a donc rien assoupli, et `AGENTS.md` reste
exact sur ce point. Le doute est clos, qu'on ne le rouvre pas.

## 23 septembre 2026 — la bascule, et ce que deux sessions concurrentes ont appris

**Bascule faite par Sadik.** `mail.mpstar.ma` pointe sur `84.247.132.33`.
Propagation constatée en 135 s (TTL 300). Le certificat importé a fait son
office : **aucune fenêtre**, le socle n'a pas cillé — `/jmap/session` rend 200
depuis le conteneur azcpge, `/api/health` rend 200.

**L'objet du chantier est atteint, et il se lit dans le journal :**

```
auth.success  listenerId = "https", localPort = 443, remoteIp = 105.71.19.63
```

Stalwart voit enfin de vraies adresses clientes, là où tout arrivait avec
celle du relais.

**Et ça ouvrait aussitôt une brèche.** `useXForwarded` valait `true` avec
`proxyTrustedNetworks` **vide** : Stalwart étant désormais exposé en direct,
n'importe qui pouvait lui envoyer `X-Forwarded-For: <adresse d'un tiers>` et
faire bannir cette adresse à sa place, ou masquer la sienne. Le mécanisme de
bannissement retourné contre lui-même. Fermé (`useXForwarded=false` +
`ReloadSettings`), et le journal montre depuis de vraies adresses sans
avertissement.

> Le réglage n'était pas faux avant : derrière nginx il avait un sens. Sortir
> une machine de derrière un relais **change la valeur de ses réglages sans
> les changer**. Ce qui protégeait peut se mettre à nuire.

**Contradiction — j'ai lu `renewBefore` à l'envers.** Voulant provoquer une
délivrance pour l'éprouver, j'ai posé `R45` en croyant avancer l'échéance.
Elle a reculé :

```
R12 → renouvellement dû le 2026-10-12
R45 → renouvellement dû le 2026-11-08
```

Le seuil compte le temps **écoulé**, pas le temps restant : `R12` est le plus
précoce des quatre, `R45` le plus tardif. Remis à `R12`. Conséquence qui
compte : **aucun réglage ne rend le renouvellement exigible aujourd'hui**, le
certificat étant trop frais (délivré le 28 août). La délivrance par ACME reste
donc **non éprouvée**.

**Deux sessions concurrentes ont travaillé sur la même tâche**, et Sadik les a
arrêtées. L'état trouvé après coup : `renewBefore` revenu à `R12`, l'objet
`Certificate` **supprimé**, `defaultCertificateId` vide — et deux redémarrages
au journal (12:09:39, puis 12:11:16 que je n'ai pas commandé).

**Le piège que ça révèle, et qui vaut pour lui-même : un certificat servi
n'est pas un certificat persisté.** Malgré l'objet supprimé et la référence
vide, `openssl` montrait toujours le bon certificat sur 443 comme sur 993 —
le processus le tenait **en mémoire**. Tout paraissait sain. Un redémarrage
l'aurait perdu, Stalwart serait retombé sur l'auto-signé, et le socle se
serait fermé sur lui-même. Vérifier ce qui est servi ne dit **rien** de ce qui
survivra au prochain démarrage : il faut interroger le magasin.

Rétabli : certificat réimporté (`jgcxix07aaqa`), `defaultCertificateId` posé.

**Chemin écarté — supprimer le certificat manuel pour forcer une délivrance.**
C'est ce que l'autre session semble avoir tenté. Ça ne déclenche rien : la
tâche de renouvellement continue de répondre « encore valide », puisqu'elle
lit le certificat en mémoire et non l'objet. On n'y gagne que la fragilité.

## 23 septembre 2026 — la délivrance, et ce qui la déclenche

**Réponse de Sadik** : `autoconfig.mpstar.ma → 84.247.132.33` posé. Le
certificat en place ne couvrant pas ce nom, le renouvellement devenait
exigible aussitôt — et la délivrance a eu lieu dans la minute, pour les deux
noms, valable jusqu'au 22 décembre, prochaine échéance au 7 novembre.

**Ce qu'il a fallu trois essais pour établir : le déclencheur.** Aucune des
deux voies évidentes ne provoque de commande ACME.

1. **`renewBefore` du fournisseur** — ne déclenche rien, et je l'avais en
   outre lu à l'envers (entrée précédente) ;
2. **la liste des noms** (`subjectAlternativeNames`) — ne déclenche rien non
   plus, alors même que le certificat en place ne couvre plus ce qu'on
   demande. Aucune tâche n'est créée ;
3. **le *type* de gestion** (`Manual` ⇄ `Automatic`) — **c'est lui**. La
   commande part dans la seconde.

Et réécrire une valeur identique ne compte pas : sans changement réel, aucun
événement, donc aucune tâche. C'est ce qui m'avait fait croire deux fois que
le mécanisme ne répondait pas, alors qu'il n'avait simplement rien reçu.

> **À retenir pour tout objet de ce serveur** : la tâche naît d'un
> *changement*, pas d'un état. Poser la bonne valeur ne suffit pas si elle y
> est déjà — il faut que le serveur voie passer une transition.

**Chemin écarté — supprimer le certificat pour forcer la main.** Essayé par
l'autre session, et sans effet : la tâche lit le certificat que le processus
tient en mémoire, pas l'objet du magasin. On n'y gagne que la fragilité
décrite plus haut.

**Relevé qui vaut pour la suite** : Stalwart ajoute **quatre noms de
lui-même** — `autoconfig`, `autodiscover`, `mta-sts`, `ua-auto-config` — et
une seule autorisation invalide fait tomber la commande entière. Tant que ces
noms n'existent pas en DNS, le SAN doit être restreint explicitement, sinon
**aucune délivrance n'aboutit jamais**. C'est exactement ce qui se serait
passé le 12 octobre si on s'était contenté de poser la gestion automatique et
d'attendre : trois tentatives silencieuses, puis un certificat expiré.

**Nettoyage fait** : `defaultCertificateId` vidé. Il désignait le certificat
importé, qui expire le 26 nov. et que plus personne ne renouvelle — une
référence devenue piège. Vérifié qu'il n'en faut pas : le port 25, qui ne
présente aucun SNI, sert bien le certificat géré du domaine.

**Ce qui n'est toujours pas prouvé, et qu'on n'anticipe pas** : le
renouvellement *automatique* du 7 novembre. On sait que Stalwart sait
délivrer ; on ne sait pas encore qu'il sait se renouveler seul. Rien ne se
supprime — ni le certificat importé, ni la lignée certbot, ni son hook — avant
de l'avoir constaté.

## 23 septembre 2026 — le pare-feu, et une épreuve qui mentait

**Contradiction — le § 9.2 disait « le courrier reste où il est ».** Vérifié
avant d'écrire la moindre règle, et faux pour l'entrant : le `MX` désigne
`mail.mpstar.ma`, un **nom**, qui a suivi la bascule. Le courrier entrant
arrive donc sur la seconde adresse. Seule l'**émission** reste sur la
première, par la route par défaut.

Et cela casse SPF, qui dit `v=spf1 mx -all` : `mx` ne résout plus que la
seconde adresse, alors que la machine émet depuis la première. Tout courrier
sortant échoue SPF en échec dur. DKIM et `p=none` limitent les dégâts, pas
plus. Porté au § 9.10 avec la correction, qui revient à Sadik.

> **La leçon**, et elle vaut au-delà d'ici : déplacer un nom déplace tout ce
> qui le désigne. Le plan raisonnait en adresses ; le DNS raisonne en noms.

**Chemin écarté — émettre depuis la seconde adresse** pour faire passer SPF
sans toucher au DNS. Son PTR est `vmi2762057.contaboserver.net` : aucune
correspondance inverse avec le nom du serveur, ce que beaucoup de
destinataires vérifient. On perdrait plus qu'on ne gagnerait.

**Une épreuve qui mentait, et qui a failli me faire conclure l'inverse.**
Pour vérifier le refus par défaut, j'ai sondé le port 587 depuis l'extérieur —
publié, mais derrière aucun service, donc parfait pour un témoin négatif. La
sonde a rendu `ECONNREFUSED` au lieu du silence attendu d'un `DROP`. J'en ai
d'abord conclu que `DOCKER-USER` ne voyait pas ce trafic, et donc que mes
règles étaient décoratives — exactement le reproche fait aux règles `ufw`.

Une chaîne jetable posée dans `INPUT`, qui compte et rend la main sans rien
changer, a montré que **le paquet n'était jamais arrivé** : ni `INPUT` ni
`DOCKER-USER` ne comptaient. Le refus venait de l'infrastructure qui sonde —
les hébergeurs bloquent couramment les ports SMTP en sortie. **On ne peut pas
éprouver 25, 465 ni 587 depuis un client d'hébergeur.**

L'épreuve valide s'est faite sur 993, qui n'est pas un port SMTP : retiré de
la liste blanche, cinq SYN comptés par la règle de refus ; remis, la poignée
de main TLS aboutit. Chaîne jetable détruite.

> **Un test négatif qui échoue ne prouve rien tant qu'on n'a pas vérifié que
> la sonde atteint la cible.** Sans les compteurs, j'aurais défait des règles
> correctes.

**Ce que le pare-feu apporte réellement, et ce qu'il n'apporte pas.** Les
quatre ports du courrier et le 443 doivent rester ouverts au monde — un MX se
joint de partout, un client de messagerie aussi. Le pare-feu ne réduit donc
presque rien de la surface *actuelle*. Son apport est ailleurs : **publier
n'expose plus**. Sans cette chaîne, un `-p 5432:5432` posé par mégarde dans un
compose ouvre la base au monde à la seconde même, sans que rien ne le dise.
C'est ce trou-là qui est fermé, et il valait d'être nommé plutôt que de
laisser croire à une protection qu'il n'offre pas.

**Persistance** : unité systemd `pare-feu-conteneurs.service`, avec
`PartOf=docker.service` — sans quoi les règles disparaissent au premier
`systemctl restart docker` en silence. Éprouvée en vidant la chaîne : le
service la repose.

## 23 septembre 2026 — la panne que le pare-feu a causée

**Sadik ne pouvait plus se connecter depuis son téléphone**, message « Échec
de la connexion au serveur ». Coupure de **52 minutes**, de 12:57:32Z
(démarrage de l'unité) à 13:49:45Z (correction). Elle est de mon fait.

**La cause.** La règle qui autorise le HTTPS de Stalwart s'écrivait :

```sh
iptables -A DOCKER-USER -i eth0 -d 84.247.132.33 -p tcp --dport 443 -j RETURN
```

Elle ne correspond **jamais**. Quand le paquet atteint `FORWARD`, le DNAT de
Docker a déjà réécrit la destination : ce n'est plus l'adresse publique mais
celle du conteneur. Toutes les connexions HTTPS neuves tombaient donc dans le
`DROP` final. Les ports 25, 465 et 993 passaient, eux, parce qu'ils ne
filtrent que le **port**, qui n'est pas traduit — d'où un courrier qui
continuait d'arriver pendant que le webmail était inaccessible.

Il faut interroger conntrack sur la destination **d'origine** :

```sh
iptables -A DOCKER-USER -i eth0 -p tcp --dport 443 \
         -m conntrack --ctorigdst 84.247.132.33 -j RETURN
```

**Ce qui a permis à l'erreur de tenir près d'une heure**, et c'est le vrai
sujet :

1. **Mon contrôle « de bout en bout » partait de la machine elle-même.** Un
   `curl` depuis l'hôte vers son adresse publique ne traverse pas `FORWARD` —
   donc pas `DOCKER-USER`. Il ne prouvait rien de ce qu'il prétendait prouver.
2. **La sonde externe a répondu 200 alors que la règle était morte** : sa
   réponse venait de son cache (quinze minutes par URL). Deux confirmations
   fausses de suite.
3. **Le compteur disait la vérité depuis le début.** Règle 4 à **0 paquet**
   alors que 1847 partaient au refus : je l'avais vu, noté comme « bizarre »,
   et poursuivi. La seule mesure fiable était sous les yeux.

> **Une règle de pare-feu ne se vérifie que par son compteur.** Ni depuis la
> machine qu'elle protège, ni par une sonde dont on ne maîtrise pas le cache.
> Un compteur à zéro sur une règle censée servir n'est pas une curiosité :
> c'est la panne.

**Écarté en chemin, et à ne pas réessayer** : le bannissement de
`87.192.41.15` (« banni pour scan », chemin `/config/…`) n'y était pour rien —
c'était un vrai scanner, banni en une seconde, 146 tentatives bloquées
ensuite. C'est la protection du chantier 0.05 fonctionnant pour la première
fois comme prévu. Vérifié aussi, et sans rapport : la chaîne de certificats
(complète, `Verification: OK`), le CORS (identique sur les deux chemins),
l'IPv6 (aucun `AAAA` sur les hôtes en jeu).

**Relevé au passage** : le pré-contrôle `/api/auth/verify` rendait bien
`{"result":"ok"}` — l'authentification côté serveur réussissait. C'est la
connexion **directe du navigateur** à `mail.mpstar.ma` qui échouait, et elle
ne laisse aucune trace dans les journaux de nginx puisqu'elle ne passe plus
par lui. Un échec sans trace, sur un chemin qu'on venait de rendre invisible.

## 23 septembre 2026 — une invitation rejetée révèle ce que la bascule a cassé

**Demande de Sadik** : activer le compte de `mouhtaj.hamza@` (superStaff) et
lui envoyer une invitation depuis `sisadmin@` ou `bakal.najia@`.

**État constaté avant d'agir** — rien à activer, tout était déjà posé : compte
Stalwart existant depuis le 19 sept., credential `Password`, rôle `n` qui est
**superStaff**. Côté SIS, `etat_invitation = invitee` depuis le 19, et
`entree_le` **vide** : invité, jamais entré. Le geste juste était donc de
**réinviter**, non d'activer.

Invitation envoyée au nom de `sisadmin@` (rôle `admin`, qui porte
`inscriptions ecrire`), plutôt que de faire partir un courrier au nom de Najia
sans qu'elle l'ait fait.

**Contradiction — la route rend « invitée » alors que le courrier est
rejeté.** `POST /api/sis/invitations` a répondu `{"etat":"invitee"}`, la base
a été datée, et **Gmail a refusé le message une seconde plus tard**. Le
commentaire du code dit « l'état ne passe à invitée qu'une fois le courrier
parti » — mais *parti* y veut dire *mis en file*, pas *remis*. La remise est
asynchrone ; son échec n'a aucun chemin de retour vers l'état de la personne.

**Et le mot de passe, lui, avait déjà changé.** La route pose le mot de passe
initial **avant** d'expédier. Vérifié : l'ancien mot de passe consigné le 19
rend désormais `401`. Hamza n'a donc **plus aucun identifiant utilisable** —
l'ancien est mort, le nouveau n'est arrivé nulle part. Sans conséquence
pratique ici, puisqu'il n'était jamais entré, mais l'ordre des opérations est
à revoir : ce qui est irréversible ne devrait pas précéder ce qui peut
échouer.

**La cause, et elle est à nous.** Le rejet dit :

```
550 5.7.25 [169.58.239.245] The IP address sending this message does not have
a PTR record setup, or the corresponding forward DNS entry does not match
```

Le PTR de l'adresse émettrice dit `mail.mpstar.ma` et l'a toujours dit. C'est
le **nom qui a bougé sous lui** ce matin : il résout désormais vers la seconde
adresse. L'aller-retour ne boucle plus, et Gmail refuse tout ce qui ne boucle
pas. **Tout le courrier sortant vers Gmail est rejeté depuis la bascule** —
un seul message l'a éprouvé parce que c'était le seul envoyé depuis.

> **Déplacer un nom déplace tout ce qui le désigne.** Le journal l'avait déjà
> écrit ce matin pour le `MX` et SPF. La même phrase valait pour le PTR, et je
> ne l'ai pas vue : un PTR ne pointe pas une adresse, il pointe un **nom**,
> et c'est le nom qu'on avait déménagé.

**Chemin écarté — émettre depuis la seconde adresse tout de suite**, ce qui
aurait réparé sans toucher au DNS. Son PTR est `vmi2762057.contaboserver.net`,
**qui ne résout vers rien** : l'aller-retour échoue là aussi. Aucune des deux
adresses ne délivre aujourd'hui. Vérifié avant de le proposer, et c'est ce qui
l'a fait abandonner.

**Conséquence sur l'argument du § 9.2** : la réputation de l'adresse
émettrice ne peut plus servir à justifier qu'on y reste — elle ne délivre
pas. Les deux corrections possibles sont au § 9.10, et l'une comme l'autre
demandent Sadik, le PTR se posant chez l'hébergeur.

**Contradiction — deux zones `mpstar.ma`, et une seule compte.** Cherchant où
poser le PTR, Sadik a trouvé une zone `mpstar.ma` chez Contabo et s'est étonné
que `mail` n'y soit pas. Relevé :

| | autorité (`nameservers.ma`) | zone Contabo |
| --- | --- | --- |
| `mail.mpstar.ma` | `84.247.132.33` | `169.58.239.245` |
| `autoconfig.mpstar.ma` | `84.247.132.33` | `169.58.239.245` |

Le registre `.ma` délègue à `ns1-4.nameservers.ma` ; les serveurs de Contabo
répondent pourtant avec leur propre SOA. **Leur zone est une copie figée
d'avant la bascule, que personne n'interroge.** Y écrire ne produit aucun
effet — et si la délégation changeait un jour, elle ressusciterait de vieilles
valeurs. À supprimer chez Contabo quand l'occasion se présentera.

**Et le rDNS n'est pas un enregistrement de zone.** Il est attaché à
l'adresse, dans la gestion des IP du VPS — d'où la confusion. La preuve qu'il
est accessible : `169.58.239.245` porte déjà `mail.mpstar.ma`, qui n'est pas
un nom Contabo.

**Résolu — le rDNS posé, la remise passe.** Sadik a posé les deux inverses
chez Contabo (gestion des IP, onglet *Reverse DNS Management*, distinct de la
gestion de zone — d'où la confusion) :

| adresse | PTR | résout en | boucle |
| --- | --- | --- | --- |
| `84.247.132.33` | `mail.mpstar.ma` | `84.247.132.33` | oui |
| `169.58.239.245` | `mpstar.ma` | `169.58.239.245` | oui |

Invitation renvoyée : `delivery.delivered`, Gmail accepte. **Le PTR suffisait**
— SPF échoue toujours pour l'adresse émettrice, mais DKIM signe et DMARC est
en `p=none`, si bien que l'alignement tient. À corriger quand même (§ 9.10
bis) : un `-all` qui échoue pèse chez d'autres destinataires que Gmail.

**Contradiction — j'ai cru que la zone Contabo portait `mail` et
`autoconfig`.** Elle ne les porte pas : elle contient un **joker**
`*.mpstar.ma → 169.58.239.245`, qui répondait pour n'importe quel nom. Sadik
avait raison, mon interprétation était fausse — la mesure était bonne, sa
lecture non. Vérifié en interrogeant un nom inventé, qui répondait aussi.

**Chemin écarté — forcer l'adresse d'émission par `sourceIps`.** Entrepris
avant de constater que le PTR seul suffisait. La forme du champ résiste :
`{"0":{"@type":"Ip", …}}` fait accepter la clé et le type, mais aucun des noms
de propriété essayés (`ip`, `address`, `ipAddress`, `host`, `hostname`,
`name`, `value`) n'est retenu. Abandonné faute d'utilité — le courrier part
et arrive. À reprendre seulement si l'on veut vraiment émettre depuis la
seconde adresse, et alors en cherchant la forme dans la source de la v0.16.19
plutôt qu'à tâtons.

**Nettoyage** : le coffre retiré. Le mot
de passe du 19 sept. avait été remplacé par la première invitation ; celui qui
vaut aujourd'hui est dans la boîte personnelle de Hamza, et n'a pas à vivre
ailleurs — c'est un mot de passe initial, qu'il doit changer.

**Relevé par Sadik — un rDNS IPv6 qui annonce un nom sans `AAAA`.** Le
panneau Contabo portait une troisième ligne :

```
2a02:c207:2353:5060::1  →  mail.mpstar.ma
```

Elle ne peut pas boucler : `mail.mpstar.ma` n'a aucun `AAAA`. Et elle ne sert
à rien — **le conteneur Stalwart n'a aucune adresse IPv6**, vérifié sur ses
deux réseaux (`annuaire` et `mail_default`, `EnableIPv6=false` tous les deux ;
`/proc/net/if_inet6` ne montre que `::1` sur `lo`). Le serveur de courrier ne
peut donc ni émettre ni recevoir en IPv6. À supprimer, et c'est tout.

**Chemin écarté — donner une `AAAA` à `mail.mpstar.ma`** pour faire boucler
cette ligne. Ce serait le piège : les clients IPv6 arriveraient alors sur
nginx, qui tient `[::]:443` — le relais que ce lot retire — et tout casserait
à l'étape 6 avec le vhost. Si l'IPv6 doit venir un jour pour le courrier, il
faudra l'activer côté Docker et donner à Stalwart une adresse à lui dans le
`/64` disponible, pas emprunter celle de la machine.

**Retenu, sur proposition de Sadik — muter l'inverse IPv6 vers `mpstar.ma`
plutôt que de le supprimer.** Les deux familles sont sur la même interface, et
`mpstar.ma` est déjà le nom que porte l'inverse de l'adresse IPv4. Meilleur
que la suppression : l'entrée devient vraie au lieu de disparaître, et le site
gagne l'IPv6 au passage.

Demande **deux gestes**, et l'un sans l'autre ne corrige rien :

1. chez Contabo, `2a02:c207:2353:5060::1 → mpstar.ma` ;
2. chez Clouder, `AAAA mpstar.ma → 2a02:c207:2353:5060::1`.

Vérifié avant de le recommander : nginx répond `200` pour `mpstar.ma` sur
cette adresse IPv6, avec le bon certificat (SAN `mpstar.ma`, `www.mpstar.ma`).
Et rien d'autre n'en dépend — le `MX` désigne `mail.mpstar.ma`, qui reste sans
`AAAA`, donc ni la remise ni le mécanisme `mx` de SPF ne changent.

**À ne pas perdre** : les écoutes IPv6 de nginx (`[::]:80`, `[::]:443`) sont
restées des jokers, l'épinglage de l'étape 0 n'ayant porté que sur l'IPv4.
C'est sans conséquence tant que Stalwart n'a pas d'IPv6 — et ce sera le même
travail qu'au matin le jour où il en aura une.

**Vérifié après les deux gestes de Sadik** — les trois inverses bouclent :

| adresse | PTR | résout en |
| --- | --- | --- |
| `169.58.239.245` | `mpstar.ma` | `169.58.239.245` |
| `84.247.132.33` | `mail.mpstar.ma` | `84.247.132.33` |
| `2a02:c207:2353:5060::1` | `mpstar.ma` | `2a02:c207:2353:5060::1` |

`mail.mpstar.ma` garde son `A` seul, le `MX` et le SPF sont intacts, le socle
rend 200 et les trois ports de courrier présentent un certificat valide.
`mpstar.ma` répond désormais dans les deux familles : le site a gagné l'IPv6
sans que rien d'autre ne change.

**Décision de Sadik (23 sept.) — `sis.`, `lms.`, `login.` et `pim.` sont morts
de belle mort ; `tex.` revient.** Retiré en conséquence, après archivage dans
`/root/sauvegardes/retrait-pim-login-20260923/` (40 Mo, surtout la base
Authentik) :

| | retiré |
| --- | --- |
| vhosts nginx | `pim.`, `login.`, `sis.`, `lms.` — fichiers et liens |
| lignées certbot | `pim.mpstar.ma`, `login.mpstar.ma` |
| conteneurs | `bulwark`, `login-worker`, `login-server`, `login-postgres`, `login-ldap` |
| volumes | les quatre `pim_bulwark-*`, et `login_database` |
| image | `ghcr.io/bulwarkmail/webmail:latest` |
| dossiers | `/opt/pim`, `/opt/login` |
| réseaux | `pim_default`, `login_default` |

**Un homonyme à ne pas confondre** : le conteneur `sis-db` qui tourne est la
base du SIS **actuel**. Retirer « sis » ne le concerne pas, et c'est
exactement le genre de nom qui fait faire une bêtise en nettoyant.

**Constat au passage — une lignée certbot survivait à son nom.**
`pim.mpstar.ma` n'avait plus aucun enregistrement DNS mais gardait son
certificat : son renouvellement ne pouvait plus aboutir. Il n'avait pas encore
échoué (l'échéance n'était pas atteinte), mais il allait le faire en
silence — le hook `reload-nginx.sh` rendant `0` quoi qu'il arrive. Retirer le
nom d'une zone sans retirer sa lignée pose une panne à retardement.

**Rien d'autre n'a bougé** : `mpstar.ma` 200, `az.` 307, `mail.` 302, le socle
joint Stalwart, IMAPS présente un certificat valide, la base SIS répond.
Restent debout et hors de ce ménage : `atelier*` et `cpge-postgres`, d'autres
projets à la charge de leur propriétaire.

## 23 septembre 2026 — clôture

**Étape 6 — le vhost de `mail.` retiré.** Le relais est sorti du chemin du
courrier. Contrôlé après rechargement : `mail.mpstar.ma` rend 302 depuis
`84.247.132.33`, le socle joint Stalwart (200), `mpstar.ma` 200, `az.` 307.
Le fragment `snippets/sondes.conf` **reste** — `az.mpstar.ma` l'inclut aussi,
et lui est toujours derrière le relais.

*(Sa copie de sauvegarde a échoué, et Sadik avait par ailleurs supprimé
`/root/sauvegardes`. Le vhost tenait en deux blocs : redirection `:80` avec
`/.well-known/acme-challenge/` sur `/var/www/acme`, et `:443` avec les
certificats certbot de `mail.mpstar.ma`, `client_max_body_size 50m`,
`snippets/sondes.conf`, et `proxy_pass http://127.0.0.1:8080` avec
`snippets/proxy-common.conf`. Rien qui ne se réécrive en cinq minutes, mais
autant que ce soit écrit.)*

**Étape 7 — l'épreuve, faite par la réalité.** Le lot 2 du § 5 demandait
qu'une sonde volontaire fasse bannir **son** adresse et non la porte. Trois
sondes réelles s'en sont chargées depuis la bascule :

| adresse | ce qu'elle cherchait | écouteur |
| --- | --- | --- |
| `87.192.41.15` | `/config/app.php` | https |
| `213.209.159.175` | `/../.env` | https |
| `66.132.172.140` | commande SMTP invalide | smtp |

**Aucune adresse interne bannie** — ni `169.58.239.245`, ni un réseau Docker.
Le service est resté debout pendant : webmail 302, socle 200. C'est
exactement ce que les trois pannes rendaient impossible, et c'est constaté,
pas simulé.

> Une épreuve que la production fournit d'elle-même vaut mieux qu'une sonde
> mise en scène : elle ne peut pas être accidentellement complaisante.
