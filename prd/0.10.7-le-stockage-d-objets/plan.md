# 0.10.7 — Le stockage d'objets

Sadik, 10 oct. 2026 : un stockage d'objets de 500 Go est souscrit chez
Contabo. Le chantier se conduit **comme la solution définitive**, non
comme un passage (§ 6 bis). Il portera **les
sauvegardes de la nuit** et **les données de production qui grossissent** —
d'abord les fichiers de Files et du courrier.

Les espaces y sont créés (`eu2.contabostorage.com`) : `sauvegardes`,
`stalwart`, et les cinq d'Overleaf.

## 1. Ce qui change depuis 0.10.3

0.10.3 avait remis la copie hors de la machine à la nouvelle infrastructure
(0.10.2, § 8). **Elle se fait maintenant** : la plateforme n'attend pas la
migration pour grossir, et rien de ce que la machine sauvegarde ne la quitte
aujourd'hui.

## 2. Le besoin, chiffré par les quotas, non par l'usage d'aujourd'hui

Aujourd'hui, Sadik seul se sert des fichiers : Stalwart pèse 100 Mo. Le
plafond se lit dans les quotas du centre :

| | personnes | plafond (courrier et Files) | au plus |
| --- | --- | --- | --- |
| élèves | 206 | 500 Mo | ~103 Go |
| enseignants | 38 | 1 Go | ~38 Go |
| staff | 4 | aucun | — |

**~140 Go pour Stalwart seul**, quand le disque de la machine en compte 193,
dont 119 libres et une alerte à 75 %. Un adoucissement : Stalwart range
chaque fichier **une seule fois** par son contenu — une pièce jointe envoyée
à 200 élèves pèse comme une seule.

Et la sauvegarde de la nuit, telle qu'elle est, ne tiendrait pas : elle
arrête Stalwart et l'archive entier — moins d'une minute à 100 Mo, une
longue coupure à 100 Go, et autant de copies entières que de nuits gardées.

## 3. Ce qu'on fait

1. **La copie hors de la machine** : chaque nuit, après la sauvegarde, la
   nuit part dans `sauvegardes`, **chiffrée avant de partir** — Contabo ne
   voit que du chiffré. Seul ce qui a changé depuis la veille s'envoie.
   La garde y est celle de la machine : sept nuits, huit semaines, un an.
   Un échec sonne sur le téléphone, comme les autres.
2. **L'épreuve du mois** se fait aussi depuis la copie distante : une nuit
   en revient, se restaure à part, et se compare.
3. **Les fichiers de Stalwart passent dans `stalwart`** — le courrier, ses
   pièces jointes, Files. La machine ne garde que l'index de Stalwart, qui
   reste petit. D'abord **essayé sur une copie**, restaurée à part depuis
   une nuit ; puis basculé en production : étape nommée, avis, sauvegarde
   d'abord.
4. **Les fichiers d'Overleaf passent aussi au stockage d'objets** (Sadik,
   10 oct.) — les fichiers déposés dans les projets et leur historique ;
   le texte des projets reste dans sa base, sur la machine. Même chemin :
   essayé sur une copie, puis basculé.
5. **La sauvegarde de la nuit refaite** pour cette forme : l'index de
   Stalwart, la base du SIS, la base d'Overleaf, les réglages — les
   fichiers sont gardés dans leurs espaces par leurs versions.

## 4. Ce qu'on ne fait pas

- **Monter le stockage d'objets comme un disque** de la machine : lent,
  fragile à la moindre coupure, et chaque programme le croirait local.
  Stalwart sait parler à un stockage d'objets ; la sauvegarde aussi.
- **Déplacer les bases** (le SIS, le texte des projets d'Overleaf) :
  petites, elles restent sur la machine et partent avec la copie de la
  nuit.
- **Ouvrir le stockage au public** : rien n'y est lisible sans clé.

## 5. Les secrets

Le mot de passe qui chiffre la copie et les clés du stockage vivent au
coffre de la machine. **Une copie du mot de passe vit hors de la
machine** (Sadik) : la machine perdue, la copie ne se relit qu'avec lui.

## 6. À trancher

1. **Le pays des données** (loi 09-08) : la machine est en France
   (Lauterbourg) ; `eu2` est à situer. 0.10.3 demandait « même pays que la
   production, ou au Maroc ».
2. **Les clés** : si Contabo n'en donne qu'une paire pour tout le compte,
   une machine compromise peut effacer la copie. Les versions de l'espace
   `sauvegardes` en sont la parade : sont-elles activées ?
3. **La garde sur la machine** une fois la copie partie : deux ou trois
   nuits suffisent, et rendent la place.
4. **Les fichiers de Stalwart chez un seul tiers** : une fois basculés, ils
   n'existent que chez Contabo, avec leurs versions. Acceptable jusqu'à
   l'infrastructure définitive, ou une seconde copie ailleurs ?

5. **Les espaces d'Overleaf** : la version posée en demande **cinq**,
   distincts, et ne sait pas en partager un — les modèles, les fichiers
   des projets, les fichiers communs, l'historique, les archives. L'espace
   `overleaf` n'en porte qu'un : quatre restent à créer, nommés par ce
   qu'ils portent (`overleaf-modeles`, `overleaf-fichiers`,
   `overleaf-communs`, `overleaf-historique`, `overleaf-archives`, par
   exemple — `overleaf` lui-même renommé ou retiré).

## 6 bis. Tranché (Sadik, 10 oct.)

1. **Le pays** : le centre est au Maroc, et aucune disposition ne
   l'empêche de garder ses données en Europe. `eu2` convient.
2. **Les clés** : une seule paire pour tout le stockage (Sadik, vérifié
   au lot 1). Les versions sont actives sur chaque espace, une version
   remplacée ou effacée gardée trente jours : elles parent une erreur, une
   purge de trop. Elles ne parent pas qui tiendrait la clé — elle efface
   aussi les versions ; seule une seconde paire de clés, ou le verrou des
   objets, le ferait, et Contabo n'offre ni l'une ni, à ce qu'on en voit,
   l'autre.
3. **Comme la solution définitive** : rien ne se pose « en attendant ».
   La machine garde **trois nuits** — de quoi restaurer vite sans
   descendre de la copie ; la garde longue (huit semaines, un an) vit
   dans la copie distante.
4. **Les fichiers chez un seul tiers** : accepté — c'est déjà mieux que
   tout sur une seule machine.
5. **Les espaces d'Overleaf** : créés, les cinq.

## 6 ter. Le passage des fichiers de Stalwart (éprouvé au lot 3)

Stalwart 0.16 ne sait pas passer d'un lieu de fichiers à un autre ; il sait
exporter et importer. Le passage, tel qu'il a réussi sur une copie :

1. **Une copie** de Stalwart, restaurée d'une nuit, exporte **ses seuls
   fichiers** — tels qu'ils sont, dans sa base.
2. **Une instance vide**, réglée sur le stockage d'objets, les importe : ils
   y partent. (Démarrée **hors réseau** pour être réglée : sinon elle range
   déjà des fichiers à elle, et l'import refuse.)
3. **Stalwart en production** est réglé sur le stockage d'objets ; ses
   fichiers y sont déjà.
4. **Ce qui est arrivé entre la nuit et le réglage** repasse par le même
   chemin, depuis une copie prise juste après : l'import est sans effet sur
   ce qui y est déjà.

Les clés du stockage arrivent à Stalwart par son environnement, depuis le
coffre ; elles n'entrent pas dans sa configuration.

**Une règle qui en découle** : une copie restaurée de Stalwart — l'épreuve
du mois, un essai — **ne touche jamais l'espace de production**. Elle
pourrait y effacer des fichiers qu'elle croit orphelins. L'épreuve du mois
reste sans réseau ; un essai se fait sous un préfixe à lui.

Aujourd'hui, 30 Mo de fichiers : l'arrêt de Stalwart se compte en
secondes, la bascule entière en minutes — à faire **avant** que les
fichiers grossissent.

## 6 ter. Le lot 7 — la nuit refaite

Depuis les lots 4 et 6, les fichiers de Stalwart et d'Overleaf vivent dans
leurs espaces ; la nuit ne porte plus que leurs index et leurs bases.

1. **Des archives non compressées.** La copie distante compresse elle-même ;
   une archive déjà compressée change entière au moindre octet, et rien ne
   se déduplique d'une nuit à l'autre. Mesuré sur les nuits des 9 et 10 oct. :
   **71 Mo envoyés au lieu de 318**. Une nuit pèse 610 Mo sur la machine au
   lieu de 320 — 1,8 Go pour les trois. Les nuits déjà gardées, compressées,
   restent lisibles : l'épreuve du mois lit les deux formes.
2. **Les versions des fichiers gardées un an**, non trente jours. Une nuit
   de la garde distante (jusqu'à un an) ne se restaure qu'avec les fichiers
   tels qu'ils étaient cette nuit-là : un courrier effacé depuis ne survit
   que par la version que l'espace en garde. Les espaces de fichiers
   (Stalwart, Overleaf) gardent leurs versions **366 jours** ; l'espace
   `sauvegardes`, que la garde de la copie élague elle-même, reste à trente.
   Coût : ce qui est effacé occupe encore sa place un an.
3. **Une copie restaurée ne touche jamais aux espaces de production.** Une
   Stalwart restaurée qui verrait l'espace `stalwart` avec des clés
   d'écriture y rangerait — ou y effacerait — selon un index ancien.
   L'épreuve du mois démarre sans réseau (c'est déjà le cas) ; une
   restauration réelle lit les fichiers d'une date par une copie de
   l'espace **tel qu'il était cette nuit-là**, dans un espace à part —
   Contabo rend un espace à une date donnée (vérifié le 10 oct.) — ou par
   des clés en lecture seule.
4. **Ce qui reste d'avant les bascules** : ~30 Mo de fichiers dans la base
   de Stalwart, ~8 Mo sur le disque d'Overleaf, le chemin du retour. Ceux
   d'Overleaf s'effacent après la première épreuve du mois depuis la
   copie (1ᵉʳ nov.) ; ceux de Stalwart restent — aucun moyen prévu par
   Stalwart de les retirer sans toucher sa base à la main, pour 30 Mo.

## 7. Les lots

| lot | | |
| --- | --- | --- |
| 1 | la copie hors de la machine | la nuit chiffrée, envoyée, gardée ; l'alerte |
| 2 | l'épreuve depuis la copie | la restauration du mois, depuis `sauvegardes` |
| 3 | les fichiers de Stalwart, à l'essai | sur une copie restaurée à part ; la durée de l'arrêt mesurée |
| 4 | les fichiers de Stalwart, en production | la bascule, en dehors des heures de cours |
| 5 | les fichiers d'Overleaf, à l'essai | fondu dans le lot 6 : une copie, vérifiée fichier par fichier, le disque gardant tout |
| 6 | les fichiers d'Overleaf, en production | la bascule, en dehors des heures de cours |
| 7 | la nuit refaite | la sauvegarde pour la nouvelle forme, et sa garde |

Le lot 1 attend les clés du stockage, au coffre.
