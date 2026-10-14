# 0.10.8 — Les fichiers reviennent sur la machine

Sadik, 14 oct. 2026 : les fichiers de Stalwart — le courrier, *Files*, les
pièces du LMS, les rapports du SIS — reviennent sur le disque de la
machine. **Restent au stockage d'objets** : les sauvegardes de la nuit
(`sauvegardes`) et les fichiers d'Overleaf (ses cinq espaces).

## 1. Pourquoi

Le stockage d'objets est trop lent pour servir des fichiers à l'écran
(incident du 14 oct., `docs/incidents/2026-10-14-les-fichiers-tardent.md`) :
un petit fichier se lit en 363 ms en médiane, 4,5 s au 9ᵉ décile, jusqu'à
6,6 s ; l'espace lui-même répond de 2 à 53 s. Stalwart n'a aucun cache de
contenu : chaque ouverture d'un document, chaque envoi, chaque pièce attend
le stockage. Une sauvegarde, elle, peut attendre : elle y reste.

Le motif de 0.10.7 — la croissance — tient toujours, mais il se chiffre :
**567 objets, 33,8 Mo** aujourd'hui ; le disque est à 26 % (50 Go sur 193)
après le ménage du 14 oct. Le plafond des quotas (~140 Go) n'est pas pour
cette année ; la veille du disque (alerte à 75 %) le dira avant.

## 2. Ce qui ne se fait pas comme à l'aller

L'aller a exporté les seuls fichiers et les a importés dans une instance
vide réglée sur l'espace. Le retour ne peut pas importer les fichiers dans
la base de production : l'import de Stalwart **refuse toute plage de clés
qui a déjà des données** (source v0.16.24, `restore.rs`, relevé de 0.10.7),
et la base de production garde les ~30 Mo de fichiers d'avant le 10 oct.

**Le retour est donc une base neuve** : un export **complet** de Stalwart
(l'export lit chaque fichier par le blob store en vigueur, donc depuis
l'espace), importé dans un répertoire de données **vierge** — jamais
démarré — où le blob store est celui par défaut, la base elle-même. Puis le
blob store réglé sur `Default`, hors réseau, et les clés retirées de la
composition. Les ~30 Mo morts disparaissent au passage.

## 3. Les étapes

1. **L'essai sur une copie** (lot 1) — la règle de 0.10.7 tient : une
   copie restaurée ne touche jamais l'espace de production.
   - La dernière nuit, restaurée dans un volume jetable.
   - L'espace `stalwart` **tel qu'il était cette nuit-là** (`rclone
     --s3-version-at`), copié dans un espace d'essai jetable ; la copie
     restaurée réglée sur lui, hors réseau.
   - Export complet, par un réseau dont la seule sortie mène au stockage
     (le relais de 0.10.7) ; import dans un répertoire vierge, sans réseau ;
     blob store réglé sur `Default` ; démarrage sans réseau.
   - **Comparer** : comptes, boîtes, nombre de messages et de nœuds de
     *Files* par compte ; chaque fichier relu, empreinte égale à celle de la
     copie d'origine ; la durée de chaque étape.
   - Tout détruire : conteneurs, volumes, espace d'essai et ses versions.
2. **La bascule en production** (lot 2), hors des heures de cours, Sadik
   prévenu (la sentinelle du courrier sonne pendant l'arrêt) :
   - sauvegarde de la nuit jouée d'abord ;
   - Stalwart arrêté ; export complet ; import dans un répertoire vierge ;
     blob store `Default` ; mêmes comparaisons qu'à l'essai ;
   - l'ancien répertoire de données **gardé à côté**, non effacé ; la
     composition d'avant gardée ; Stalwart relancé sur la base neuve, sans
     les clés du stockage ;
   - recette : courrier, *Files*, une pièce du LMS, un rapport du SIS, un
     document de l'éditeur — ouverts, et chronométrés.
3. **La nuit et l'épreuve du mois** (lot 3) : l'archive de Stalwart porte de
   nouveau ses fichiers ; l'épreuve du mois les relit. Le chemin de
   restauration « espace à la date de la nuit » (0.10.7, lot 7) ne vaut
   plus que pour les nuits d'avant le retour.

## 4. Le retour du retour

Tant que l'ancien répertoire de données et l'espace `stalwart` sont gardés,
revenir à l'état d'avant tient en une commande : la composition d'avant, sur
l'ancien répertoire. **Ce qui arrive après la bascule n'existe que dans la
base neuve** : passé le premier jour, revenir perdrait ces messages. L'ancien
répertoire s'efface après la première épreuve du mois réussie (1ᵉʳ nov.).

## 5. À trancher

1. **L'espace `stalwart`** après le retour : ses versions sont gardées
   366 jours (0.10.7, lot 7). Le vider après le 1ᵉʳ nov., ou le garder
   comme trace des nuits du 10 au 14 oct. ?
2. **L'heure de la bascule** : l'arrêt est de l'ordre de la lecture des 567
   objets depuis l'espace — mesuré à l'essai.

## 6. Les lots

| lot | | |
| --- | --- | --- |
| 1 | l'essai | sur une copie de la nuit et un espace d'essai ; durées mesurées |
| 2 | la bascule | Stalwart sur une base neuve, fichiers sur le disque |
| 3 | la nuit et l'épreuve | les fichiers dans l'archive, relus chaque mois |
