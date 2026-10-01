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

## 1ᵉʳ oct. 2026 — lot 2

**Question → réponse (Sadik)** : le relais s'expose « sous az.mpstar.ma,
par le socle » — une route `/api/relai` vers le conteneur, aucun geste root.

**Contradiction — changer de relais ne changeait rien aux appareils déjà
inscrits.** Le socle gardait l'abonnement du navigateur dès qu'il portait
*une* clé, sans vérifier que c'était celle du relais ; et il se contentait
de rafraîchir l'abonnement JMAP, qui pointait toujours vers le relais
public. Un téléphone déjà activé serait resté sur l'ancien chemin, en
silence. Le relais d'inscription est désormais retenu par compte ; une
inscription antérieure compte pour le relais par défaut, et se refait.

**Chemin écarté — construire l'image du relais depuis l'URL git au commit.**
`docker build <dépôt>#<sha>` ne sait pas aller chercher un commit ; le dépôt
se clone, le commit se fixe, l'image se construit de là
(`relai-push:d4f34c0`).

## 1ᵉʳ oct. 2026 — lot 6

**Question → réponse (Sadik)** : après la réinscription à notre relais et un
avis d'essai envoyé de sisadmin@, « Ça marche. Je viens de recevoir une
notification. » La cause du silence était en amont du téléphone : la
vérification perdue par Stalwart v0.16.19, un relais public qui ne
connaissait plus l'un des appareils. Le relais maison montre désormais
chaque maillon dans ses journaux et ses métriques.

**Contradiction — la notification touchée hors session menait à l'accueil.**
Sadik : « La première a mené vers la page d'accueil car je n'étais pas
connecté, la deuxième vers Mail avec le dernier message en sélection. » Le
garde de session revérifie la session quand l'onglet redevient visible —
ce que fait le toucher d'une notification — et partait à la connexion sans
retenir la page : la connexion finie, on tombait à l'accueil. Il la retient
désormais. La deuxième était la notification d'essai, sans lien : elle
retombait sur la liste du courrier ; elle ouvre l'accueil.

**Contradiction — l'abonnement du téléphone meurt sans que personne le
sache.** Second avis d'essai, 16:43 : Stalwart pousse, le relais remet, et
le service de push de Chrome répond « unregistered ». Entre 13:47 et
16:43, Chrome a remplacé l'abonnement du téléphone ; le relais l'a oublié.
Le socle n'écoutait pas `pushsubscriptionchange`, et à la réouverture il
aurait rendu au relais l'abonnement mort, que le navigateur peut encore
présenter. Deux remèdes : le service worker réinscrit lui-même le nouvel
abonnement ; la réouverture, si le relais ne connaît plus l'appareil,
prend un abonnement neuf.

**Contradiction — la réparation ne tournait pas sur l'appareil à réparer.**
Après le remède précédent, rien n'est revenu au relais malgré plusieurs
réouvertures (Sadik). La resynchronisation n'opérait que sur un appareil
« activé », c'est-à-dire tenant encore un abonnement du navigateur — celui
que Chrome venait de retirer. L'appareil passait pour désactivé, et rien
ne le relançait. Elle opère désormais sur un appareil activé *ici* :
permission accordée, inscription retenue — ce que la désactivation
efface. Réactivé depuis les réglages, le téléphone a reçu l'avis (3).
