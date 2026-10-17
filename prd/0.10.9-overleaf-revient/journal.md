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
