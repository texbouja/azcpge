# Journal — 0.04.7, les notifications fiables

## 29 oct. 2026 — l'ouverture

**Question → réponse (Sadik)** : « Est-on obligé de passer par Mail et
Stalwart pour envoyer une notification ? La plateforme ne peut-elle pas
émettre une notification sans déposer un message dans Mail ? Le support
d'iOS n'est pas un objectif. » Réponse de l'agent, au plan (§ 1) : non.
La contrainte vient de JMAP push, qui ne porte aucun contenu. Web Push ne
demande que l'abonnement du navigateur et la clé VAPID, et nous avons les
deux.

**Contradiction — 0.04.2 posait le courrier comme seul porteur.** « Pour
notifier quelqu'un, le SIS lui envoie un mail » valait tant que Stalwart
était l'émetteur. Depuis 0.04.3, le relais et la clé VAPID sont chez
nous : la doctrine ne tient plus que pour le courrier lui-même.

**Contradiction — l'abonnement JMAP expire en sept jours.** 0.04.3 a
réparé la vérification perdue et l'abonnement remplacé par le
navigateur, mais l'échéance de Stalwart (7 jours au plus, v0.16.24) ne
se renouvelle qu'à l'ouverture du socle. Les relevés du relais vont dans
ce sens : 157 abonnements JMAP créés en 25 jours pour 80 appareils, soit
près de la moitié de recréations. À mesurer compte par compte au lot 1.

**Contradiction — l'échéance de sept jours n'explique pas le silence de
Sadik.** L'agent l'avait désignée comme cause probable. Sadik : « J'utilise
la plateforme au quotidien. Les notifications sont mortes depuis
longtemps. En fait elles n'ont marché que pendant une période courte après
le chantier qui les a introduites. » Son essai du jour (Firefox du
téléphone connecté à son compte, courrier envoyé de mouhtaj.hamza@ depuis
Chrome) a montré trois autres défauts : Firefox n'était pas inscrit malgré
un réglage actif (C7) ; le Chrome du téléphone, inscrit pour lui mais
connecté à mouhtaj.hamza@, a lu l'aperçu dans la mauvaise boîte (C5) ; le
Chrome de bureau, seul, a reçu l'aperçu de son courrier.

**Question → réponse (Sadik)** : second essai, courrier envoyé du Chrome
de son ordinateur vers son compte : « le mobile a reçu une notification ».
Les journaux le confirment (12:49:36 UTC) : Stalwart pousse à ses deux
appareils, et le Chrome du téléphone, connecté à son compte, reçoit
l'aperçu du courrier (245 octets, 8 s après) et l'affiche. Le Chrome de
l'ordinateur, connecté au compte qui envoyait, reçoit un aperçu vide
(30 octets) et se tait : C5 à l'envers. La chaîne tient quand le
navigateur est connecté au compte de l'appareil ; elle se tait dès qu'un
autre compte y est ouvert.

**Question → réponse (Sadik)** : « Je change effectivement de compte dans
Chrome (PC et mobile), parfois dans la même session, parfois dans deux
sessions ouvertes simultanément, dont l'une est dans une fenêtre de
navigation privée. » C5 est donc la cause ordinaire de son silence : la
notification ne sonne que si le compte de l'appareil est celui de la
session ouverte à ce moment-là. Exigence posée au plan (§ 4) : plusieurs
comptes par navigateur, une notification qui porte son texte.

**Contradiction — le webhook créé ne partait pas.** Créé par le CLI
(`events` s'écrit en objet, `{"message-ingest.ham": true}`, pas en
liste), il n'a rien envoyé au premier courrier de Sadik : Stalwart ne
charge sa télémétrie qu'au rechargement des réglages
(`Action ReloadSettings`), comme le dashboard n'obéit qu'à
`UpdateApps`. Rechargé, le courrier suivant est arrivé au récepteur.
Webhook supprimé, réglages rechargés, récepteur arrêté : aucun webhook
ne reste.

**Question → réponse (Sadik)** : sur les arbitrages du § 4. « 1. je ne
comprends pas. 2. Oui pour tous les éléments de l'inventaire. Tout ce
qui entre dans Mes tâches est notifié. 3. Oui pour garder trace des
dernières notifications, celles du système ayant tendance à disparaître
trop vite. » La question du relais était technique : l'agent la tranche
(§ 4.2, le socle le remplace, même clé VAPID), et le dit en clair à
Sadik, qui peut la reprendre.

## 29 oct. 2026 — lot 2

**Question → réponse (Sadik)** : « Essai envoie bien des notifications. Je
l'ai essayé avec deux comptes dans la même session Chrome. À chaque fois
je dois désactiver/réactiver le relais pour associer les notifications au
compte actif. Ce que je pense est normal et ne sera pas gênant pour un
utilisateur lambda puisqu'il sera le seul à utiliser son mobile. L'autre
cas de figure, plusieurs utilisateurs sur une même machine, je pense que
personne ne s'attendra à recevoir des notifications dans une telle
situation. » Relevé après l'essai : 4 appareils inscrits au socle, aucun
ne sert deux comptes à la fois — désactiver un compte retire encore
l'abonnement du navigateur quand le client croit qu'aucun autre compte ne
s'en sert. Plusieurs comptes par navigateur n'est donc pas tenu de bout en
bout ; Sadik ne le demande pas. **Un compte actif par navigateur** suffit :
la notification porte son texte, et sonne quel que soit le compte ouvert
(C5 levé).

## 29 oct. 2026 — lot 3

**Question → réponse (Sadik)** : essai de la cloche sur son téléphone
(notification du système, compteur, toucher, ligne de la cloche) : « Tout
marche comme prévu. »
