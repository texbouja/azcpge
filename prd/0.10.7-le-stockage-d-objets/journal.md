# 0.10.7 — journal

## 10 oct. 2026

**Contradiction** : 0.10.3 (§ 4 bis) et 0.10.2 (§ 8) remettaient la copie hors de la machine à la nouvelle infrastructure. Sadik, 10 oct. : elle se fait maintenant, avec le stockage d'objets Contabo — la croissance n'attend pas la migration.

**Relevé** : quotas en base — plafond Stalwart élève 500 Mo, enseignant 1 Go ; 206 élèves, 38 enseignants, 4 staff. Stalwart 100 Mo ; une nuit ~330 Mo (Overleaf 290 Mo) ; volume des nuits 2,2 Go ; disque 193 Go, 74 utilisés.

**Relevé** : `eu2.contabostorage.com` à 3–5 ms de la machine (TLS compris : ~30 ms) ; la machine est à Lauterbourg (FR), AS51167.

**Relevé** : doc Stalwart (blob store, page datée du 3 oct. 2026) — blobs adressés par empreinte BLAKE3, deux dépôts identiques partagent un objet ; le blob store `Default` réutilise le data store. Variante S3 : `bucket`, `region` (`Custom` : point d'accès et nom de région), `accessKey`, `secretKey` (en ligne, variable d'environnement ou fichier), `keyPrefix`, `timeout` 30 s, `maxRetries` 3, `verifyAfterWrite`. Aucune procédure de passage d'un blob store à un autre.

**Relevé** : le binaire posé (`stalwart --help`, v0.16.24) offre `--export <PATH>` et `--import <PATH>` — tout le store. Piste du lot 3 : exporter, poser le blob store S3, importer ; à éprouver sur une copie, le serveur arrêté. La page « migration » de la doc courante rend 404 ; celle de 0.15 ne vaut pas pour 0.16.

**Relevé** : l'environnement d'essai de Stalwart a été retiré (clôture de l'essai) : le lot 3 restaure une nuit à part, comme l'épreuve du mois.

**Contradiction** : le plan gardait Overleaf sur la machine ; Sadik crée l'espace `overleaf` le jour même — ses fichiers passent au stockage d'objets (plan § 3.4).

**Relevé** : Overleaf posé = `sharelatex/sharelatex:ext-ce` (image du 10 sept. 2026). Son `settings.js` et `history-v1/config/custom-environment-variables.json` lisent : `OVERLEAF_FILESTORE_BACKEND=s3`, `OVERLEAF_HISTORY_BACKEND=s3`, cinq espaces — `OVERLEAF_FILESTORE_TEMPLATE_FILES_BUCKET_NAME`, `OVERLEAF_HISTORY_PROJECT_BLOBS_BUCKET`, `OVERLEAF_HISTORY_BLOBS_BUCKET`, `OVERLEAF_HISTORY_CHUNKS_BUCKET`, `OVERLEAF_HISTORY_ZIPS_BUCKET` ; `*_S3_ENDPOINT`, `*_S3_PATH_STYLE` (vrai hors AWS), `*_S3_REGION`. Aucun préfixe de clé : un espace par usage. La doc Overleaf (S3) en compte quatre et renvoie la reprise de l'existant à un guide à part. Aujourd'hui : `data/history` 8,4 Mo ; le gros de la nuit Overleaf (290 Mo) est sa base Mongo.

**Relevé** (Sadik : se référer au fork posé, overleaf-cep) : révision posée `32c6e48` (branche `ext-ce`, 9 sept. 2026). Le wiki du fork (accueil, variables d'environnement) ne dit rien du stockage d'objets ; le code posé fait foi et ne diffère pas de l'amont. `history-v1` : clé d'un fichier de projet `<projet>/<h2>/<reste>`, d'un morceau d'historique `<projet>/<morceau>`, d'une archive `<projet>/…` — et la suppression d'un projet efface tout le préfixe `<projet>/` de l'espace des fichiers de projet (`blob_store/index.js`, l. 130). Un espace partagé y perdrait l'historique et les archives du projet : les cinq espaces distincts sont une nécessité.

**Question** (plan § 6, cinq points) — **réponse de Sadik, 10 oct.** : 1. Maroc, aucune disposition légale en cause ; 2. ne sait pas si la paire de clés vaut pour tout le compte (à vérifier au lot 1) ; 3. conduire le chantier comme définitif ; 4. un seul tiers accepté ; 5. les cinq espaces d'Overleaf créés, même point d'accès.

