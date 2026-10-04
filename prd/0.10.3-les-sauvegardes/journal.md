# 0.10.3 — Journal

## 3 oct. 2026 — l'ouverture

**Numérotation.** Premier chantier de l'ordre tiré de l'audit 0.40 ; dans
la dizaine de l'infrastructure, après `0.10.1` et `0.10.2` : `0.10.3`.

**Relevé — Stalwart range tout dans une base RocksDB** (`DataStore` :
RocksDB ; `BlobStore` : celle du `DataStore`) : messages, fichiers et
agendas dans un seul répertoire. La documentation de la version posée et
le support de Stalwart veulent une copie **service arrêté** ; l'archive du
1ᵉʳ oct. (0.04.3) a été prise ainsi.

**Contradiction — la place de 3 h 15 est prise** dans la crontab de
`deploy` par la sauvegarde de l'ancien MPStar, dont le script n'existe
plus : elle échoue chaque nuit. Sadik : aucune trace de l'ancien projet ne
doit vivre sur la machine (0.40). Elle part au lot 1.

**Question** — plan § 4 : la destination hors de la machine, l'heure de
l'arrêt nocturne, la durée de garde, le lieu de la clé de chiffrement.

**Question → réponse (Sadik).** La destination : la même machine pour
l'instant ; une politique plus stricte après la migration vers la nouvelle
infrastructure (0.10.2) — le lot 2 attend. L'heure : 2 h 30. La garde :
celle du plan. La clé de chiffrement, quand il y en aura une : sur le poste
de Sadik et dans son application d'authentification.

## 3 oct. 2026 — lot 1

**Contradiction — `sudo` ne transmet pas l'environnement** : le mot de
passe de la base n'arrivait pas à `pg_dump` (`-e PGPASSWORD` vide sous
`sudo -u deploy`). Il passe par `--env-file`, que Docker lit sous `deploy`
lui-même : jamais sur une ligne de commande.

**Contradiction — l'épreuve a sonné.** Le premier essai, en échec, a
envoyé une vraie alerte à Sadik. Désormais seule la vraie nuit
(`sauvegardes-nuit`) alerte.

**Éprouvé sur l'essai** : le Stalwart d'essai arrêté, copié, relancé et de
nouveau sain ; la base et les réglages lus en production ; une nuit de
3,7 Mo, manifeste compris ; le volume d'épreuve effacé. **Non éprouvé** :
l'arrêt de l'atelier, qui aurait coupé les professeurs un samedi soir — la
première nuit réelle le fait, et la recette (lot 4) la relit.

**Fait** : la ligne de la sauvegarde de l'ancien MPStar retirée de la
crontab de `deploy` (Sadik, 0.40 : aucune trace de l'ancien projet).

## 3 oct. 2026 — lot 3

**Relevé — Stalwart restauré démarre sans réseau.** Sa configuration tient
en un `config.json` qui renvoie à la base ; son admin de secours vient de
son fichier d'environnement. Une copie restaurée, montée par
`volume-subpath` (`d` → les données, `c` → la configuration) dans un
conteneur `--network none`, répond à `/jmap/session` et à l'admin de
secours : la preuve est le nombre de comptes, noté avant l'arrêt et
retrouvé dans la copie.

**Éprouvé sur l'essai** : une nuit d'essai restaurée et conforme (base :
248 personnes, 7 709 séances, 236 identités… ; Stalwart d'essai : 5
comptes). Falsifiée (un compte noté changé), l'épreuve échoue dès les
empreintes du manifeste. Jetables détruits et recomptés ; volume d'essai
effacé.

## 4 oct. 2026 — lot 4

**Contradiction — l'épreuve sautait en silence une archive absente.**
Après le renommage d'Overleaf (4 oct.), elle cherchait `overleaf.tar.gz`
dans une nuit qui portait encore `atelier.tar.gz`, et la jugeait conforme
sans l'avoir lue (`[ -f ] && tar`). Elle lit désormais chaque archive que
le MANIFESTE nomme, et exige celle des réglages.

**Question → Sadik.** L'alerte d'essai du canal, envoyée le 4 oct. vers
17 h (« Recette 0.10.3 — essai du canal ») : reçue sur le téléphone ?

**Question → réponse (Sadik, 4 oct.), la copie hors de la machine.** Il n'y
aura pas de sauvegarde hors de la machine avant la migration de la
plateforme vers sa nouvelle infrastructure ; 0.40 prépare justement cette
migration. Le lot 2 passe à 0.10.2 (§ 8), et ne retient pas la clôture.
L'alerte d'essai du 4 oct. ne la retient pas non plus : le canal a déjà
sonné (lot 1).

**Question → réponse (Sadik, 4 oct.), l'alerte d'essai.** Elle est arrivée
sur son téléphone à 15 h 11, sous le titre « Recette 0.10.3 — essai du
canal ».
