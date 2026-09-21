# 0.04.2 — Les notifications, avec l'existant

> **Sous-chantier d'inventaire, puis d'une application.** Il documente ce que
> la pile en place permet — et **s'arrête là** : rien n'est à réécrire dans le
> socle, rien n'est à ajouter au serveur. Sadik, 21 sept. 2026 : *« documenter
> ce qu'il est possible de faire avec l'existant, sans plus »*.

## 1. La pile, de la norme à l'écran

Quatre couches, et il faut les tenir séparées : ce qui bloque à l'une ne se
contourne pas à l'autre.

| | ce qu'elle transporte | ce qu'elle interdit |
| --- | --- | --- |
| **JMAP push** (RFC 8620 §7) | un `StateChange` : « ce compte a changé » | **aucun contenu applicatif** |
| **EmailPush** (draft-ietf-jmap-emailpush) | des identifiants de messages qui ont passé un filtre serveur | idem — le client va lire |
| **le relais Bulwark** | réveille l'appareil, par FCM ou Web Push | il ne voit pas le courrier |
| **le *service worker*** | fabrique titre et corps **en allant lire le mail** | rien à afficher sans mail |

**Un push ne porte jamais de texte applicatif.** RFC 8620 §7 : le serveur
pousse un changement d'état, le client va chercher la donnée. Notre Stalwart
le confirme — `maxPushSize` : *« Maximum size in bytes for a Web Push
notification payload ; **EmailPush objects are truncated** to fit »*.

**Conséquence, et c'est toute la doctrine de ce sous-chantier :**

> **Pour notifier quelqu'un, le SIS lui envoie un mail.** Le porteur de
> notification, ici, c'est la boîte aux lettres.

Ce n'est pas un pis-aller. Le mail est déjà chiffré en transport, déjà
archivé, déjà consultable depuis n'importe quel client, déjà soumis aux
permissions du compte — et le SIS sait déjà l'envoyer (`lib/sis/invitation.ts`
enchaîne `Email/set` puis `EmailSubmission/set`). Aucune brique à ajouter.

## 2. Ce qui existe et que nous n'employons pas

**Une boîte de notifications côté serveur, en lecture seule.**
`lib/pending-notification-store.ts` sert deux types que le serveur enregistre
et que le client affiche puis détruit : `ShareNotification` (RFC 9670 §3) et
`CalendarEventNotification` (draft-ietf-jmap-calendars §7). C'est du
**contenu**, pas un simple réveil — mais **le SIS ne peut rien y déposer**.
RFC 9670 §3, mot pour mot :

> *ShareNotifications are **only created by the server; users cannot create
> them explicitly***. […] *Only destroy is supported; any attempt to
> create/update MUST be rejected with a "forbidden" SetError.*

Et ces types-là **ne réveillent pas un téléphone** : l'abonnement Web Push du
socle est réduit à `EmailDelivery`, délibérément — `Email` et `Mailbox`
produisaient des notifications parasites à chaque mutation.

**Les alarmes de calendrier.** `CalendarAlarm` est un objet de configuration
réel sur la version posée : `enable`, `fromEmail`, `fromName`, `template`,
`minTriggerInterval`, `allowExternalRcpts`. Une alarme sur un événement fait
partir un mail **émis par le serveur**, sans une ligne de code.

**Elle ne convient pas à un rappel conditionnel.** Une alarme part à un
décalage fixe, inconditionnellement : elle ne peut pas savoir si l'appel a été
fait. Notée ici parce qu'elle conviendra parfaitement à ce qui **ne dépend que
de l'heure** — « le conseil de MP2 commence dans dix minutes ».

**Le serveur sait pousser lui-même.** Notre Stalwart annonce
`urn:ietf:params:jmap:webpush-vapid` (RFC 9749) et publie sa clé
`applicationServerKey`. Avec `PushSubscription.keys{p256dh, auth}` de
RFC 8620, il peut chiffrer et livrer directement au service de push du
navigateur — **sans relais tiers**. Le socle ne s'en sert pas : il prend la
clé chez le relais et fait pointer l'abonnement sur lui. Le relais Bulwark ne
mentionne RFC 9749 nulle part ; c'est un angle mort d'amont, pas un arbitrage.

> **Hors de ce sous-chantier**, et volontairement : c'est un travail sur le
> socle, pas sur le SIS. Consigné pour que la décision reste ouverte.

## 3. Ce que le relais apprend, et qui décide

L'inscription envoie au relais `accountLabel: username` — **l'adresse entière**
de la personne. Le relais ne voit pas le courrier (il retient un jeton, des
clés, un libellé de 120 caractères au plus, des horodatages, purgés à 90 jours
d'inactivité), mais il apprend **qui reçoit du courrier et quand**.

Par défaut il s'agit de `notifications.relay.bulwarkmail.org`, un tiers. Le
socle permet à l'administration d'en imposer un autre — `pushRelays`,
`pushRelayUrl`, `pushRelayUrlLocked` — et le relais est auto-hébergeable
(`github.com/bulwarkmail/relay`).

**Décision à prendre par le centre, pas par l'agent** : relais public, relais
du centre, ou chemin natif RFC 9749. Le sous-chantier ne tranche pas ; il pose
la question et donne les trois portes.

## 4. Peut-on verrouiller l'activation ?

Question de Sadik. **Il y a trois verrous, et deux seulement sont à nous.**

**1. Le réglage applicatif — verrouillable aujourd'hui, sans code.** Le socle
porte un mécanisme de restriction d'administration :
`restrictions['emailNotificationsEnabled'] = { locked: true, value: true }`
force l'interrupteur à *activé* et le grise. L'écran des réglages le lit déjà
(`isSettingLocked`).

**2. L'invite d'activation — modifiable, mais ce n'est qu'une invite.**
`push-notification-prompt.tsx` la retient par compte (`wasDismissed`) et
« Ne plus me le rappeler » l'éteint définitivement. La rendre récurrente, ou
lui retirer ce bouton, est un petit changement. Mais elle **demande**, elle
n'accorde rien.

**3. La permission du navigateur — elle ne nous appartient pas.** C'est le
mur, et il est net : **aucun site ne peut s'accorder la permission à
lui-même**. La spécification WHATWG délègue aux implémentations et ne prévoit
rien pour l'auto-octroi ; MDN ne montre l'appel que depuis un clic.

> **L'intention de Sadik est inversée par la plateforme.** « L'utilisateur
> n'a qu'à les bloquer au niveau système s'il n'en veut pas » suppose un
> défaut à *activé*. Sur le web, le défaut est **désactivé**, et seul
> l'utilisateur peut l'ouvrir.

**La seule façon d'accorder sans demander est d'administrer le poste** :
`NotificationsAllowedForUrls` (Chrome/Edge, par GPO ou MDM) accorde la
permission à une origine donnée. Réaliste sur les machines du centre ;
**irréaliste sur les téléphones personnels des professeurs**, qu'il faudrait
enrôler dans une gestion de flotte.

**Ce qu'on retient donc** : verrouiller le réglage applicatif (gratuit),
rendre l'invite insistante plutôt que congédiable (petit), et **ne rien
promettre au-delà** — un professeur qui refuse la permission ne recevra pas de
notification, et c'est le navigateur qui en décide.

**Et le rappel ne repose pas sur elle.** Le mail part de toute façon : sans
permission il attend dans la boîte au lieu de sonner. Le rappel **dégrade**,
il ne tombe pas.

## 5. Ce qu'on ne fait pas

- **aucune réécriture du socle** — ni RFC 9749, ni type poussé en plus
  d'`EmailDelivery`, ni relais du centre ;
- **aucune notification qui ne soit un mail** — les autres voies sont fermées
  en écriture, et le constater était l'objet de l'inventaire ;
- **aucun enrôlement d'appareil** ;
- **aucune alarme de calendrier** tant qu'un besoin purement horaire ne s'est
  pas présenté.

## 6. Les lots

**Lot 1 — le rappel d'appel non fait.** La première application, et elle est
choisie pour ce qu'elle éprouve : un rappel **conditionnel**, que ni une
alarme de calendrier ni un abonnement push ne savent exprimer.

*La règle.* Trente minutes après le début d'une séance dont l'appel n'est pas
fait, celui qui la tient reçoit un mail. **Une seule fois par séance** : un
rappel qui se répète devient un bruit qu'on filtre.

*Qui l'envoie.* Un rappel automatique n'a personne derrière lui. Il part donc
d'une **identité de service**, dont le mot de passe vit dans `/opt/secrets` et
nulle part ailleurs. Ce n'est pas `expedierInvitation`, qui emprunte la boîte
de celui qui agit.

*Quand il tourne.* Le créneau existe : `veiller-sur-stalwart.sh` est déjà en
`cron` toutes les cinq minutes. Le rappel prend le même chemin.

*Ce qu'il ne fait pas.* Il ne relance pas, il ne remonte pas à la direction,
il ne compte rien. Un rappel, et c'est tout.

*Ce qui se trace.* L'envoi, comme toute écriture. Et **la marque du rappel se
pose en base** : sans elle, le passage suivant renverrait le même mail cinq
minutes plus tard.
