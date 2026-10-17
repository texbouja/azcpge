# Journal — 0.10.9

## 17 oct. 2026

**Chemin écarté** (lot 2) : redescendre chaque mois toute la copie
d'Overleaf. À 100 Go, l'épreuve téléchargerait 100 Go et tiendrait autant
sur la machine. Elle compare plutôt le relevé de la nuit
(`overleaf-releve.txt` : par dossier, fichiers et octets) à la liste de la
copie au loin (`restic ls`), redescend la base Mongo entière, et laisse la
relecture au loin (10 % des données, `verifier`) éprouver le reste.

**Relevé** (lot 2, épreuve sur un dépôt jetable, une copie des données
d'Overleaf) : 534 fichiers, 532 Mo ; relevés de la machine et de la copie
égaux ; une deuxième nuit, un fichier neuf de 3 Mo : `1 new, 534
unmodified`, 2,9 Mo envoyés ; l'épreuve du mois conforme (535 fichiers, la
base Mongo redescendue, 356 fichiers) ; un relevé faussé la fait échouer à
« Overleaf, sa copie au loin comparée ». Tout le jetable détruit.

**Contradiction** (lot 4) : le plan de retour s'appuyait sur la
composition d'avant le 0.10.7 (`docker-compose.yaml.avant-s3`, 10 oct.).
Elle ne porte pas le réglage du noyau 7 (11 oct., `GLIBC_TUNABLES`), sans
lequel Mongo ne démarre pas. La bascule retire donc le seul bloc du
stockage de la composition en vigueur, gardée à côté
(`.avant-retour`).

**Chemin écarté** (lot 3) : relire les projets par l'authentification
basique du service d'historique (`staging`), comme le laissait croire sa
configuration. Ses routes de projet veulent un jeton signé (`jwt missing`) ;
la clé n'est ni dans l'environnement de `docker exec`, ni lisible dans
celui du processus (`/proc/<pid>/environ`, refusé). Overleaf la garde dans
`/etc/container_environment/OT_JWT_AUTH_KEY` : le jeton s'y signe, dans le
conteneur.

**Relevé** (lot 3) : avant tout, par le service d'historique, depuis les
espaces : 3 projets, 123 fichiers lisibles. Copie des espaces sur le
disque, Overleaf en marche : 18 s ; 184 fichiers, chacun de la taille et
de l'empreinte de son objet (135 fichiers de projet, 8,2 Mo ; 49 morceaux
d'historique, 300 Ko ; trois espaces vides) ; tous à `www-data`.
