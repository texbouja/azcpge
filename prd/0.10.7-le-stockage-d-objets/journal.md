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

**Relevé** (lot 1, épreuve sur un dépôt local jetable, détruit après) : restic 0.19.1 (image épinglée). Les sept nuits de la machine envoyées en 19 s, chacune à sa date (`--time`) ; la même nuit renvoyée : 2 s. Une nuit restaurée : ses empreintes égales au MANIFESTE. Dépôt de 7 nuits : 2,15 Go — **presque aucune déduplication d'une nuit à l'autre** : les archives sont compressées (`tar czf`), et un octet changé change tout le fichier compressé. ~310 Mo par nuit gardée, ~8,5 Go pour la garde d'un an : supportable, à reprendre au lot 7 (archives non compressées ; restic compresse lui-même).

**Relevé** : dans un conteneur, restic prend pour hôte le nom du conteneur, aléatoire — la garde (`forget`, groupée par hôte et chemin) ne reconnaîtrait aucune nuit. L'hôte est posé (`RESTIC_HOST`), et la nuit montée seule à un chemin fixe (`volume-subpath`, Docker 29.7).

**Relevé** : `sauvegarder-la-nuit.sh` tourne depuis l'arbre de travail (`azcpge-sauvegarde.service`). Brancher la copie avant que les clés soient au coffre ferait échouer la nuit — et la garde locale avec. Le branchement attend les clés et l'`init`.

**Question** (§ 6, point 2 : une paire de clés par espace ?) — **réponse de Sadik** : une seule pour tout le stockage. Vérifié : la paire liste et ouvre les sept espaces.

**Relevé** : les sept espaces étaient sans versions (`Unversioned`). Posées par l'AWS CLI 2.37.2 (image épinglée ; `AWS_REQUEST_CHECKSUM_CALCULATION=when_required` hors AWS) : `put-bucket-versioning Enabled`, puis un cycle de vie — versions anciennes expirées à 30 jours, envois en plusieurs parties abandonnés à 7. Contabo accepte et relit la règle ; qu'il l'exécute se vérifie après le 10 nov. `get-object-lock-configuration` : erreur de l'outil, sans réponse lisible — verrou des objets non établi.

**Relevé** : dépôt distant créé (`sauvegardes`), les sept nuits de la machine envoyées en 1 min 55 s ; 2,15 Go. La nuit du 9 oct. restaurée depuis Contabo en 14 s, empreintes égales au MANIFESTE ; `restic check` sain.

**Relevé** (lot 2) : l'épreuve du mois descend désormais la dernière nuit de la copie distante (`copier-hors-machine.sh descendre`), après en avoir relu 10 % (`check --read-data-subset`). Premier passage, 10 oct. : nuit du 10 oct. descendue en 8 s, conforme — base (personnes 248, séances 7777, identite.user 237…), Stalwart 296 comptes ; 1 min 10 s en tout ; conteneurs et volumes jetables détruits.

**Relevé** (sous-utilisateurs Contabo, capture de Sadik) : droits « S3 Object Storage Read Only » ou « Read and Write », sur tout le stockage — pas d'espace désigné. Une paire en lecture seule servirait l'épreuve du mois ; l'écriture des nuits exige « Read and Write », qui efface aussi. Le point 2 du § 6 bis reste tel quel.

**Relevé** (lot 3, schéma lu sur la version posée, par erreurs de validation JMAP sur une copie jetable) : `x:BlobStore` est un singleton (`ids:["singleton"]`), aujourd'hui `{"@type":"Default"}` (les fichiers dans RocksDB ; `x:DataStore` RocksDb, `blobSize` 16834). Variante S3 : `bucket`, `region: {"@type":"Custom","customEndpoint","customRegion"}`, `accessKey` et `secretKey` de type secret — `Value` (`secret`), `EnvironmentVariable` (`variableName`) ou `File` (`filePath`) —, `keyPrefix`, `timeout` 30000, `maxRetries` 3, `verifyAfterWrite` vrai. `customRegion: "default"` convient à Contabo. Le `config.json` de démarrage ne porte que la base (`{"@type":"RocksDb","path":…}`) : tout le reste vit dans la base.

**Relevé** (source v0.16.24, `crates/common/src/manager/backup.rs`, `restore.rs`) : l'export lit chaque fichier par le blob store **en vigueur** ; l'import l'écrit par le blob store **en vigueur** (`put_blob`, LZ4), et refuse tout fichier de vidage dont la plage de clés a déjà des données dans la base cible. `EXPORT_TYPES=blob` → `subspace_t` (les fichiers) et `subspace_k` (leurs liens). La variante `Sharded`, seule à combiner deux lieux, est sous licence entreprise (SEL) : pas de lecture de repli.

**Chemin écarté** : importer dans une instance vide démarrée **avec** réseau — elle a rangé des fichiers à elle au démarrage, et l'import de `subspace_t` refuse (« target database already contains data »). Démarrée `--network none`, réglée, arrêtée, puis importée : accepté.

**Relevé** (lot 3, épreuve) : nuit du 10 oct. ; export des fichiers 30,5 Mo en 31 s ; import dans l'instance réglée S3 (préfixe `essai/`) : 456 objets, 32,1 Mo. La copie complète basculée sur S3 (préfixe `essai/`), isolée sur un réseau Docker `--internal` dont la seule sortie est un relais `socat` vers `eu2.contabostorage.com:443` (`--add-host`, TLS de bout en bout ; Internet direct injoignable vérifié) : les trois messages du compte de recette, empreintes SHA-256 égales avant, à chaud et après relance ; un fichier de 50 Ko déposé par la copie apparaît dans l'espace (457 objets) et se relit à l'identique. Tout détruit après : conteneurs, réseau, volumes, et chaque version des objets `essai/` (0 objet, 0 version).

**Relevé** : `/opt/mail` (composition et environnement de Stalwart) appartient à `deploy` — le lot 4 ne demande pas `root`. Les clés S3 y entreront par un fichier du coffre à elles seules, non par l'environnement de restic.

**Relevé** (lot 4, 10 oct. après-midi) : sauvegarde de la nuit jouée d'abord, à 14 h 05 (copie distante et garde de trois nuits comprises : 04–07 oct. retirées de la machine). `stalwart-fichiers-vers-s3.sh` : Stalwart arrêté **249 s** (14 h 08 → 14 h 12) — l'import vers l'espace a pris ~3 min, contre moins d'une sur la copie. `x:BlobStore` = S3, espace `stalwart`, sans préfixe ; clés par l'environnement (fichier du coffre à Stalwart seul, ajouté à la composition ; l'ancienne gardée `docker-compose.yaml.avant-s3`). Après : les trois messages du compte de recette, empreintes égales ; espace 532 objets, 32,5 Mo ; un fichier neuf de 40 Ko y entre (533) et se relit à l'identique ; la sentinelle du courrier repasse au vert.

**Contradiction** : la sentinelle du courrier a sonné pendant l'arrêt (« panne non réparée », 12 h 10 UTC) — attendu, mais Sadik n'était pas prévenu. Elle n'a pas de mode « maintenance » ; elle ne relance rien d'elle-même (journal de Docker : aucun `start stalwart` entre l'arrêt et la relance par la composition). Pour la bascule d'Overleaf : prévenir avant.

**Relevé** : les fichiers d'avant la bascule restent aussi dans la base RocksDB (l'export ne retire rien) — ~30 Mo morts, le chemin du retour tant qu'on le garde. Les fichiers neufs n'existent que dans l'espace : la nuit (`stalwart.tar.gz`) ne les porte plus ; leur garde est celle de l'espace (versions, 30 jours). À reprendre au lot 7.

**Relevé** (lots 5–6) : sur disque, un fichier d'Overleaf est rangé au chemin de sa clé (`FSPersistor`, sous-répertoires) — le passage est une copie, sans export. `history_store.js` décompresse lui-même les morceaux d'historique (`gunzipStreamToBuffer`), sans s'en remettre à l'en-tête `Content-Encoding` : une copie simple se relit ; ils partent quand même typés comme Overleaf les écrit (`application/json`, `gzip`). Les clés de l'historique n'ont pas de repli sur `AWS_*` (`OVERLEAF_HISTORY_S3_*`) ; celles du filestore, si. Aujourd'hui : `overleaf-project-blobs` 132 fichiers (8,1 Mo), `overleaf-chunks` 44, pas de `overleaf-global-blobs` ni `overleaf-zips`, `template_files` vide. Première copie faite Overleaf en marche : 176 objets, empreintes MD5 égales au disque, un à un. Empreinte d'avant par le service d'historique (`/api/projects/<id>/latest/history`, `/blobs/<hash>`) : 2 projets, 120 fichiers lisibles. L'essai sur une copie (lot 5) est fondu dans cette vérification : le disque garde tout, le retour est la composition d'avant.

**Question** : la bascule d'Overleaf (`overleaf-fichiers-vers-s3.sh`, ~1 min d'arrêt) a été refusée par le contrôle d'autorisations de la session (déploiement en production) — Sadik la lance, ou l'autorise.

**Question** (bascule d'Overleaf refusée par le contrôle d'autorisations) — **réponse de Sadik** : il l'a jouée lui-même, 10 oct. après-midi.

**Relevé** (lot 6) : `overleaf-fichiers-vers-s3.sh` — Overleaf arrêté **34 s** ; composition d'avant gardée (`docker-compose.yaml.avant-s3`). Après : `OVERLEAF_HISTORY_BACKEND=s3`, `OVERLEAF_FILESTORE_BACKEND=s3` dans le conteneur ; par le service d'historique, les 2 projets et leurs 120 fichiers relus, empreintes égales à celles d'avant. Pas d'écriture d'essai dans un projet réel : la première modification d'un projet ajoutera un morceau à `overleaf-historique` (44 aujourd'hui) — à constater. Les fichiers restent aussi sur le disque (~8 Mo), chemin du retour tant qu'on les garde ; à reprendre au lot 7.

**Relevé** (lot 7, déduplication mesurée) : nuits des 9 et 10 oct. envoyées dans un dépôt restic jetable, sans réseau. Archives compressées : 314 puis 318 Mo envoyés. Décompressées : 297 puis **71 Mo**. Une nuit non compressée : 610 Mo sur la machine.

**Relevé** (lot 7) : l'épreuve du mois, jouée sur un volume jetable (`SOURCE=locale`), conforme sur une nuit en `.tar` (empreintes recalculées) puis sur la nuit d'origine en `.tar.gz` — base, Stalwart démarré (296 comptes), archives relues. Volume détruit.

**Relevé** (lot 7) : les sept espaces avaient `versions-anciennes` à 30 jours. Les six espaces de fichiers passent à 366 (`regler-les-espaces.sh`, relu) ; `sauvegardes` reste à 30. `rclone` 1.75.1, `--s3-version-at` sur `stalwart` : 0 objet à 12:00 UTC (avant la bascule de 12:08), 539 à 12:30 et maintenant — Contabo (Ceph) rend un espace à une date. Une restauration réelle copie l'espace à la date de la nuit dans un espace à part, et y pointe la Stalwart restaurée.

**Relevé** : l'environnement de Stalwart que l'épreuve passe à la copie restaurée ne porte aucune clé S3 — elles sont dans un fichier du coffre à part : la copie, sans réseau et sans clés, ne peut toucher l'espace de production.

**Chemin écarté** : retirer de la base RocksDB de Stalwart les ~30 Mo de fichiers d'avant la bascule (`subspace_t`). Stalwart n'en prévoit aucun moyen hors de sa console de base (`stalwart -o`), à la main, sur la base de production : le risque passe de loin le gain. Ils restent.

