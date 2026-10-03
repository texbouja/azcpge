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
