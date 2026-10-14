# Journal — 0.10.8

## 14 oct. 2026

**Contradiction** : 0.10.7 (plan § 1) tenait le stockage d'objets pour la
solution définitive des fichiers de production. Mesuré le 14 oct. : un
petit fichier se lit en 363 ms en médiane, jusqu'à 6,6 s ; l'espace répond
de 2 à 53 s. Sadik : les fichiers reviennent sur la machine ; sauvegardes et
Overleaf restent à l'espace.

**Contradiction** : le retour prévu par `stalwart-fichiers-vers-s3.sh`
(« régler à nouveau le blob store sur `Default` ») ne rend que les fichiers
d'avant le 10 oct. : ceux écrits depuis n'existent que dans l'espace.

**Relevé** (source v0.16.24, `backup.rs`) : l'export parcourt les liens des
fichiers (`SUBSPACE_BLOB_LINK`) et lit chaque fichier par le blob store en
vigueur, **un à un** ; un fichier absent de l'espace est **passé sans
erreur** (`if let Some(blob)`), une erreur de lecture arrête l'export.
`EXPORT_TYPES` vide : les huit familles. (`restore.rs`) : l'import refuse
toute plage de clés non vide, sauf l'identifiant du nœud ; les fichiers
partent par le blob store ouvert au démarrage de l'import, jamais changé en
cours ; les fichiers de vidage s'importent en parallèle, sans ordre.

**Chemin écarté** : n'exporter que les fichiers et les importer dans la base
de production — elle garde ~30 Mo de fichiers d'avant le 10 oct. dans la
même plage, et l'import refuse. Les retirer d'abord à la main a déjà été
écarté en 0.10.7. Le retour se fait par une base neuve, importée entière.

**Relevé** : l'espace `stalwart` porte 567 objets, 33,8 Mo ; à la date de
la nuit du 14 oct. (00:30:47 UTC), 566. `rclone` refuse d'écrire dans un
espace lu à une date : la date se pose sur la source seule, par une chaîne
de connexion (`:s3,version_at='…':stalwart`) — lu et vérifié.

**Relevé** : `/opt/mail` garde trois anciens répertoires de données de
Stalwart (`data.casse-20260909-2225`, `data.sauvegarde-20260909-2210`,
`data.sauvegarde-20260916`), d'avant 0.04.3. Signalés à Sadik au ménage
du disque, non touchés.

**Question** : le script règle le blob store par la porte de secours de
l'instance visée — l'agent ne s'en sert pas. Sadik lance l'essai.

**Relevé** (lot 1, essai joué par Sadik, 14 oct.) : nuit du 14 oct. ;
espace d'essai à la date de la nuit, 566 objets, 34 Mo, copié en 128 s.
Export complet (19 plages) : **172 s**, 37 Mo — les fichiers lus un à un
dans l'espace en font l'essentiel. Import dans un répertoire vierge : 1 s.
Base neuve réglée sur `Default`, démarrée sans réseau : 297 comptes, autant
qu'avant. Fichiers relus de la base neuve : `subspace_t` identique octet
pour octet à celui lu dans l'espace (35 498 530 o). Conteneurs, volumes,
réseau et espace d'essai détruits, vérifié après (sept espaces restants).

**Relevé** : l'arrêt de Stalwart en production se chiffre d'après l'essai —
comptage 32 s, export ~3 min, import, réglage 33 s, comparaison 31 s,
relance : **~5 min**.
