# 0.05 — L'adresse que Stalwart voit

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
| 2 — l'éprouver | **n'a pas pu se faire**, et ce qu'on a vu est négatif : le réglage ne corrige pas l'attribution des bannissements |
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
