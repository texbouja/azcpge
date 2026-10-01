# Journal — 0.04.3, les notifications consolidées

## 1ᵉʳ oct. 2026 — le diagnostic

**Question → réponse (Sadik)** : « On met à jour Stalwart vers v0.16.24. On
met en place notre propre relais des notifications. Le tout dans 0.04.3.
Un examen plus profond est peut-être nécessaire : boujaida.sadik@ avait
activé les notifications, il n'en a jamais reçu. »

**Contradiction — l'abonnement existe, la notification ne vient pas.**
Relevé au nom de boujaida.sadik@ (lecture seule, à sa demande) : deux
abonnements `EmailDelivery`, et onze courriers arrivés en boîte depuis le
25 sept. Au relais public, l'un des deux appareils est « actif », l'autre
**inconnu** (« Unknown subscription ») : Stalwart lui pousse ses arrivées,
qui ne vont nulle part. Le service worker, lui, affiche toujours quelque
chose quand un push l'atteint (« New mail » à défaut d'aperçu) : la chaîne
casse avant le téléphone. Le relais public ne se laisse pas observer plus
loin.

**Contradiction — l'activation échoue en rouge.** Stalwart v0.16.19 n'émet
qu'une `PushVerification` par compte et par minute, et **jette** celle d'un
abonnement créé dans la fenêtre d'un autre ; le code amont le dit
(« the confusing "Timed out waiting for PushVerification" error »). Les
notes de v0.16.24 le corrigent, avec trois défauts de livraison des push.

**Chemin écarté — reproduire la perte de vérification.** Une écoute locale
ne reçoit rien : Stalwart refuse toute URL d'abonnement qui n'est pas
`https`. Passer par le relais public aurait envoyé des abonnements
d'épreuve à un tiers. Les notes de version et le code amont suffisent.

**Chemin écarté — le pare-feu.** Le refus par défaut de `DOCKER-USER`
(0.05) aurait pu couper Stalwart du relais : il le joint en 0,09 s.

## 1ᵉʳ oct. 2026 — lot 1

**Contradiction — le 30 sept., Stalwart devait rester en v0.16.19** (0.24 :
« on attend la mise à jour tzdata »). La perte des vérifications de push
change la donne ; Sadik décide la montée. v0.16.24 ne porte toujours pas
tzdata 2026c : les événements créés au calendrier gardent leur heure de
trop.

**Contradiction — `/opt/sauvegardes` appartient à `root`.** La sauvegarde
d'avant montée va dans un volume nommé, `stalwart-sauvegardes`
(`stalwart-avant-v0.16.24-20261001T130429Z.tar.gz`, 38 Mo), prise service
arrêté pour être cohérente. Comme `sis-sauvegardes`, aucun conteneur en
marche ne le monte : jamais de `docker volume prune`.
