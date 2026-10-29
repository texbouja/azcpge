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
