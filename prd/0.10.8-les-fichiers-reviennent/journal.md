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

**Relevé** (lot 2, bascule jouée par Sadik, 14 oct., 12 h 18 → 12 h 24
UTC) : nuit jouée d'abord ; Stalwart arrêté **340 s** ; export 239 s,
40 Mo ; 297 comptes avant et après ; fichiers relus identiques octet pour
octet (38 503 326 o). Ancien répertoire gardé
(`data.avant-disque-20261014-1218`), composition d'avant gardée. Lecture
d'un petit fichier, mesurée comme le matin sur 20 fichiers : médiane
**3 ms** (363 avant), maximum 5 ms (6,6 s avant) ; la tâche des programmes,
à blanc : 0,15 s (12 à 44 s avant).

**Contradiction** : le répertoire de données de Stalwart ne porte pas que
sa base — `journal/` y tient les journaux de Stalwart et de la sentinelle
(`veiller-sur-stalwart.sh`). L'export ne le porte pas ; la base neuve est
partie sans lui, et Stalwart ne le recrée pas. Le script le recopie
désormais ; pour cette bascule, la copie est à faire à la main (la session
de l'agent n'écrit pas dans le répertoire de production).

**Relevé** : deux alertes au téléphone pendant le passage — la sentinelle
(l'arrêt, attendu) et un battement de l'horloge (10 h 55 UTC), tombé sur
la relance du socle à la bascule de 0.15.4 (« connection reset ») ; le
battement suivant est passé.

**Question** (Sadik, 14 oct. après la bascule) : le goulot ne vient-il pas
de notre côté ? Mesures brutes hors plateforme, client S3 minimal (SigV4,
Node), espace d'essai créé puis retiré : réseau hors de cause (TLS 12–25 ms,
machine et conteneur pareils) ; métadonnées rapides (HEAD 5 ms) ; contenu
lent — médiane 50–175 ms, 9ᵉ décile 300–450 ms, pointes de 2–3 s ; lecture
de tout l'espace, un à un, 91–154 s, contre 172–239 s par l'export de
Stalwart. Le client de Stalwart double au plus ; le stockage reste à 30–60
fois le disque. Le retour tient. Détail dans le rapport d'incident.

**Relevé** : `journal/` recopié par Sadik, Stalwart relancé ; le journal du
jour s'écrit de nouveau (788 478 → 792 437 o).

**Question** (le stockage, après les mesures brutes) — **réponse de
Sadik** : on reste sur la configuration actuelle, fichiers sur le disque,
en attendant de trouver mieux.
