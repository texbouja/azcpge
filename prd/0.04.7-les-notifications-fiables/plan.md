# 0.04.7 — Les notifications, fiables

Suite de 0.04.2 (l'inventaire) et de 0.04.3 (notre relais). Sadik,
29 oct. 2026 : un nouveau chantier, qui **commence par un audit** du
système de notifications en place, pour le rendre ensuite **plus fiable
et mieux optimisé**. Il pose une question : *« est-on obligé de passer
par Mail et Stalwart pour envoyer une notification ? La plateforme ne
peut-elle pas émettre une notification sans déposer un message dans
Mail ? »* **iOS n'est pas un objectif.**

Le constat de départ (Sadik) : les notifications se désactivent seules ;
elles ne viennent que du courrier, et bien des gestes qui mériteraient
d'être notifiés (publier un article) n'envoient pas de courrier. Les
rappels de la plateforme, eux, encombrent les boîtes de messages qui
n'ont d'intérêt qu'au moment du rappel (rapport de 0.95).

## 1. La question : faut-il passer par Mail ?

**Non.** La contrainte vient de JMAP, pas de Web Push.

- **JMAP push** (RFC 8620 § 7) ne transporte aucun contenu : Stalwart
  annonce qu'un compte a changé, le client va lire. Tant que **Stalwart**
  est l'émetteur, il faut un courrier pour que le téléphone sonne :
  c'était la doctrine de 0.04.2 (« pour notifier, le SIS envoie un
  mail »).
- **Web Push** (RFC 8030, chiffrement RFC 8291, VAPID RFC 8292) ne
  demande à l'émetteur que deux choses : l'**abonnement du navigateur**
  (son adresse au service de push, ses deux clés), et la **clé VAPID**
  qui l'a signé. Il porte un contenu chiffré pour le seul navigateur
  (4 Ko au plus), que le service de push (Google, Mozilla, Microsoft) ne
  lit pas.
- Ces deux choses sont **déjà chez nous** : le relais (0.04.3) garde
  l'abonnement de chaque appareil, et la clé VAPID est au coffre. Le
  courrier n'est qu'un **déclencheur** : Stalwart pousse au relais, le
  relais à l'appareil. Le socle peut déclencher lui-même, sans courrier,
  au nom de la plateforme.

Mail et Stalwart ne restent nécessaires que **pour notifier l'arrivée
d'un courrier**. Et même là, il y a un autre chemin que l'abonnement
JMAP de chaque personne : un **webhook** de Stalwart (`WebHook`,
événement `message-ingest.ham`, existe sur la version posée, `describe`)
préviendrait le socle de chaque arrivée, pour tout le centre, sans
abonnement par personne. Le contenu de l'événement reste à éprouver
(§ 3).

## 2. L'audit — ce qui est établi (29 oct.)

Relevé sur la machine : code du socle, code et données du relais
(`relai-push:d4f34c0`, abonnements, métriques, journaux depuis le
4 oct.), schéma de Stalwart v0.16.24.

### Ce qui coupe les notifications sans que personne le sache

| # | constat | preuve | effet |
| --- | --- | --- | --- |
| C1 | **L'abonnement JMAP expire au bout de 7 jours.** Stalwart borne `expires` à 7 jours (v0.16.24) ; seul le navigateur de la personne le renouvelle, **quand elle ouvre le socle** (`resyncWebPush`, une fois par jour au plus). | commentaire de `lib/web-push.ts` ; 157 vérifications Stalwart au relais en 25 jours, soit 157 abonnements JMAP créés pour 80 appareils. Un renouvellement n'en crée pas : près de la moitié sont des recréations, le précédent ayant disparu | une semaine sans ouvrir la plateforme, et plus rien ne sonne, sans aucun signe. C'est la notification qui devait la faire rouvrir. Un risque pour qui vient peu ; **pas la cause** du silence chez Sadik, qui ouvre la plateforme chaque jour (C5 à C8). |
| C2 | **Un appareil hors ligne plus d'une heure perd la notification.** Le relais remet avec `TTL: 3600`. | `webpush.js` du relais | un téléphone éteint la nuit ne reçoit pas les rappels du soir |
| C3 | **Le relais oublie un appareil** sans push depuis 90 jours, ou dès que le service de push répond 404/410 (abonnement remplacé par le navigateur). Le second cas se répare au prochain démarrage du socle, ou par le service worker (`pushsubscriptionchange`, 0.04.3). | `store.js`, `server.js` du relais ; 2 appareils retirés pour cause « gone » | silence jusqu'à la prochaine ouverture |
| C4 | **25 appareils sur 80 n'ont jamais reçu un seul push.** | `subscriptions.json` du relais | à expliquer (lot 1) : aucun courrier reçu depuis l'inscription, ou abonnement JMAP perdu (C1), ou vérification jamais faite |

| C5 | **L'aperçu lit la boîte de la session ouverte, pas celle que la notification désigne.** Sous l'identité du socle, `/api/push/preview` ignore `accountId` (le commentaire dit le contraire). Un appareil inscrit pour un compte, sur un navigateur où un autre compte est connecté, cherche le courrier dans la mauvaise boîte. Il ne le trouve pas, et se tait s'il n'y a pas de non-lu. | essai de Sadik, 29 oct. 12:37 : Stalwart pousse à ses deux appareils, Google accepte. Le Chrome de bureau reçoit l'aperçu de son courrier (243 octets) ; le Chrome du téléphone, où mouhtaj.hamza était connecté, reçoit `{"email":null,"unreadTotal":0}` (30 octets) et se tait | silence, ou pire : le courrier d'un autre compte affiché sous le nom du premier |
| C6 | **Sans session, l'aperçu répond 401**, et le service worker affiche « New mail », en anglais, sans lien. | journal nginx : 3 réponses 401 au téléphone de Sadik le 28 oct. | une notification qui ne dit rien |
| C7 | **Le réglage paraît actif sur un navigateur qui n'est pas inscrit.** Dans le Firefox du téléphone de Sadik, les notifications semblent actives, mais aucun des deux appareils de la liste n'est « Cet appareil » : les deux sont des Chrome (`fcm.googleapis.com`). | captures de Sadik, 29 oct. ; `subscriptions.json` | on croit recevoir, on ne recevra rien |
| C8 | **Des push remis sans que le service worker se réveille.** Le 23 oct., le relais remet 27 push à Google, et aucun service worker n'appelle l'aperçu de la journée ; le 26 oct., 5 push et aucun réveil. D'autres jours, la plupart réveillent. | journaux du relais et de nginx, 15 au 29 oct. | la coupure est sur l'appareil, et le serveur ne la voit pas : il faut que le service worker dise ce qu'il a fait (lot 1) |

### Ce qui pèse sans servir

| # | constat | preuve |
| --- | --- | --- |
| P1 | **Chaque ouverture du socle refait l'inscription** : clé VAPID, inscription au relais, liste des abonnements JMAP, et souvent leur recréation suivie d'une attente de vérification (jusqu'à 75 s, Stalwart n'en émet qu'une par minute et par compte). | 1 358 inscriptions et 1 399 lectures de clé au relais pour 80 appareils ; 844 interrogations de vérification ; montée de 12 par jour (début oct.) à plus de 100 par jour (depuis le 21 oct.) |
| P2 | **Le relais réécrit tout son fichier** d'abonnements à chaque inscription. | `store.js` |
| P3 | **Chaque notification est un courrier** : une boîte encombrée de rappels sans durée de vie, au point qu'une tâche a dû les purger avant le lancement (`purger-les-avis.ts`). | `lib/sis/courrier.ts` : 18 appelants |

### Ce qui ne notifie pas

| # | constat |
| --- | --- |
| N1 | **Un geste sans courrier ne notifie personne** : publier un article, par exemple. La liste exacte des gestes, et de ceux qui devraient notifier, reste à faire avec Sadik (lot 1). |
| N2 | **La notification ne porte rien** : le service worker va lire le courrier (`/api/push/preview`, avec le cookie de session) pour composer titre et corps. Sans session, ou si la lecture échoue, il affiche « New mail ». |

### Sûreté

| # | constat |
| --- | --- |
| S1 | Les routes du relais sont publiques sous `/api/relai`, sans authentification. Qui connaît l'identifiant d'un appareil (128 bits aléatoires, gardés dans le navigateur) peut lui faire envoyer un push, ou réécrire son inscription. Risque faible ; à fermer si le socle devient l'émetteur. |

## 3. L'audit — ce qui reste à mesurer (lot 1)

1. **Les abonnements JMAP, compte par compte** : leur nombre, leur
   échéance, leur rapprochement avec les appareils du relais. Le socle
   sait lire une boîte au nom de son titulaire (`jetonAuNomDe`, comme
   `purger-les-avis.ts`), en lecture seule. Cette mesure confirme ou
   infirme C1 et explique C4.

   **Mesuré le 29 oct.** (`scripts/az/notifications-releve.ts`, 236
   comptes lus, 2 refusés par Stalwart après cinq essais) :

   | constat | nombre |
   | --- | --- |
   | abonnements JMAP | 67, sur 57 comptes (10 comptes en ont deux), tous `EmailDelivery` |
   | échéance restante | 6 jours au plus pour tous ; 41 à 6 jours, 26 entre 0 et 5 : **C1 confirmé**, Stalwart borne à 7 jours |
   | appareils du relais rattachés à un abonnement JMAP | 66 |
   | **appareils du relais sans abonnement JMAP** | **15, sur 8 comptes** : Stalwart ne leur poussera plus rien. Dernier contact il y a 4 à 27 jours. 10 Chrome, 4 iPhone, 1 Firefox |
   | abonnements JMAP vers un appareil que le relais ne connaît pas | 0 |
   | appareils jamais poussés (C4) | 27 : 7 parmi les 15 orphelins, 20 rattachés mais sans courrier reçu depuis leur inscription |

   Chez Sadik : 2 abonnements JMAP (ses deux Chrome), et 4 appareils
   orphelins de plus au relais. La liste des réglages ne montre que les
   deux premiers : les orphelins ne se voient nulle part.
2. **Le webhook de Stalwart** : un webhook d'essai vers le socle, un
   courrier reçu, ce que l'événement `message-ingest.ham` porte
   (destinataire, compte, identifiant du message ?), puis retiré.
   Créer un `WebHook` change la configuration de Stalwart : **le geste
   revient à Sadik** (procédure au § 3.1).

   **Éprouvé le 29 oct.** (Sadik : « exécution »). Un événement par
   courrier reçu, en JSON, sans le sujet ni le corps :

   | champ de `data` | ce qu'il dit |
   | --- | --- |
   | `accountId`, `documentId` | le compte et le message, en identifiants internes de Stalwart (nombres) |
   | `mailboxId` | les dossiers où le message est rangé : la boîte de réception se distingue des indésirables |
   | `from`, `to` | l'expéditeur et les destinataires |
   | `messageId`, `blobId`, `size`, `queueId` | l'en-tête `Message-ID`, le contenu brut, la taille, la file de livraison |

   De quoi notifier le bon compte sans abonnement JMAP : le socle lit le
   sujet au nom du titulaire (comme l'aperçu aujourd'hui, mais **côté
   serveur**, sans la session du navigateur), puis pousse aux appareils.
   Reste à établir au lot 4 : le passage de l'identifiant interne
   (`accountId`, `documentId`) à l'identifiant JMAP, ou s'en tenir à `to`
   et au `Message-ID`. Le webhook se signe (HMAC, `signatureKey`) : le
   socle vérifiera la signature.
3. **Ce que fait le service worker** : à chaque push, il dit au socle ce
   qu'il a fait (affiché, tu, et pourquoi ; erreur). Sans cela, C8 reste
   invisible. Un essai réglé avec Sadik : Chrome du téléphone connecté à
   son compte, un courrier envoyé d'un autre appareil.
4. **L'inventaire des gestes** : pour chaque geste du SIS et du LMS, s'il
   envoie un courrier aujourd'hui, et s'il devrait notifier. Tableau
   soumis à Sadik.

### 3.1 Le webhook d'essai — procédure (Sadik)

L'agent monte un récepteur jetable sur `mail_default`
(`ecoute-webhook:8099`). Il n'écrit que la **forme** des événements (noms
des champs et types), jamais leurs valeurs : pendant l'essai, les vrais
courriers du centre passent. Puis, depuis la machine, avec l'admin de
secours (LISEZMOI du coffre) :

```sh
stalwart-cli create WebHook --json '{"url":"http://ecoute-webhook:8099/","enable":true,"events":{"message-ingest.ham":true},"eventsPolicy":"include","level":"info","lossy":false}'
stalwart-cli create Action --field '@type=ReloadSettings'   # sans lui, rien ne part
# un courrier arrive (n'importe lequel) ; l'agent lit la forme
stalwart-cli delete WebHook --ids <id>
stalwart-cli create Action --field '@type=ReloadSettings'
```

### 3.2 L'inventaire des gestes (29 oct.)

Ce qui avise **par courrier** aujourd'hui (`expedierCourrier` et ses enveloppes, 26 fichiers
appelants) :

| domaine | geste | destinataires | nature |
| --- | --- | --- | --- |
| fils (0.23) | un message dans le fil d'une publication, d'une annonce du Mur, d'un article, d'une colle, d'une carte TIPE, d'une réclamation | l'autre partie, les mentions, les réponses ; un avis par heure et par fil | moment |
| LMS | une annonce au Mur ; une publication aux classes et activités ; une activité formée | membres, classes | moment |
| colles | le colloscope publié ou sa semaine changée ; une colle d'une période ; le programme de colle paru ou changé | élèves, colleurs | moment |
| SIS | une note rendue ; une réponse du suivi TIPE ; un plafond (quota) atteint | l'élève, la personne | moment |
| rapports | le rapport de colle, en PDF | l'élève | **durable** |
| identité | l'invitation ; le mot de passe oublié ; l'accès à Overleaf | la personne | **durable** |

Ce qui **n'avise personne** :

| geste | pourquoi |
| --- | --- |
| un article publié au blog | « aucun courrier » (0.36, plan § 1) |
| les rappels de *Mes tâches* : l'appel, le cahier de textes, le programme de colle, les rapports | retirés par 0.29.2 : des courriers « vite périmés qui encombrent les boîtes ». La tâche paraît dans *Mes tâches*, sans notification |

Une notification sans courrier rend ces deux lignes possibles : le rappel
« fais l'appel » redevient un rappel, sans rien laisser dans la boîte.
**Ce qui notifie, et ce qui reste un courrier : à Sadik** (§ 4).

## 4. L'orientation

**Le socle devient l'émetteur des notifications.**

- Les **appareils** de chaque personne (abonnement Web Push du
  navigateur) vivent dans la base du socle. Ils n'ont pas d'échéance à
  sept jours : seul le navigateur peut les remplacer, et le socle le
  sait par 404/410.
- Une **notification** est un objet du socle : titre, texte, lien,
  durée de vie. Elle part directement aux appareils, chiffrée,
  **sans courrier**. Un rappel « fais l'appel » ne laisse rien dans la
  boîte.
- **Le courrier** notifie par le même chemin : le webhook de Stalwart
  prévient le socle, qui pousse aux appareils du destinataire. Plus
  d'abonnement JMAP par personne, plus d'échéance à sept jours.
- **Le relais** : soit le socle le remplace (la bibliothèque `web-push`
  suffit), soit il reste comme simple émetteur derrière le socle, fermé
  au dehors.
- **Ce qui reste un courrier** : ce qui a une valeur durable
  (invitation, rapport de colle en PDF). Ce qui n'a d'intérêt qu'au
  moment présent (rappel, avis de publication) devient une notification.

**Plusieurs comptes par navigateur** (Sadik, 29 oct.) : on change de
compte dans le même Chrome, au bureau comme au téléphone ; deux sessions
peuvent être ouvertes à la fois, dont une en navigation privée. D'où :

- la notification **porte son texte et son lien**, et ne dépend jamais
  de la session ouverte (C5, C6 disparaissent) ;
- un navigateur n'a qu'**un** abonnement Web Push par profil : le socle
  l'enregistre une fois, et y rattache **chaque compte** qui l'active.
  Changer de compte n'en retire aucun ; seul « Désactiver », pour un
  compte, le détache ;
- la notification **nomme le compte** quand le navigateur en porte
  plusieurs ; la toucher, quand un autre compte est ouvert, le dit au
  lieu d'ouvrir une page qui n'est pas la sienne ;
- la **navigation privée** n'a pas de Web Push (le navigateur le
  refuse) : les notifications vont au profil ordinaire du même
  navigateur, s'il est inscrit. Le réglage, en navigation privée, le dit.

### 4.1 Les arbitrages (Sadik, 29 oct.)

| question | réponse |
| --- | --- |
| les gestes qui notifient | **tous ceux de l'inventaire** (§ 3.2), l'article de blog compris. Ce qui n'a d'intérêt qu'au moment présent devient une **notification seule**, sans courrier ; le rapport de colle en PDF et les courriers d'identité restent des courriers, notifiés comme tout courrier reçu |
| *Mes tâches* | **tout ce qui y entre est notifié** : l'appel, le cahier de textes, le programme de colle, les rapports. Le rappel « fais l'appel » revient, sans rien laisser dans la boîte |
| garder trace | **oui** : les dernières notifications se gardent dans le socle, lues ou non. Celles du système disparaissent trop vite |
| le relais | choix de l'agent (§ 4.2), que Sadik peut reprendre |

### 4.2 Le relais : le socle le remplace

Le relais (`relai-push`, le programme de Bulwark) fait deux choses :
garder l'abonnement de chaque navigateur, et lui envoyer le push. Le
socle doit de toute façon tenir lui-même les appareils, compte par
compte (plusieurs comptes par navigateur) : un second registre au relais
serait un doublon à tenir d'accord. Envoyer un push est une affaire de
quelques lignes avec la bibliothèque `web-push`, que le relais emploie
déjà.

**Le socle tient les appareils et envoie lui-même**, avec la **même clé
VAPID** que le relais : les abonnements déjà pris par les navigateurs
restent valables, personne n'a à réactiver. Le relais s'arrête quand le
courrier passe par le webhook (lot 5) : ses routes publiques sans
authentification (S1), son oubli à 90 jours (C3) et son `TTL` d'une
heure (C2) partent avec lui.

## 5. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **l'audit** | fait : § 2 et § 3 |
| 2 — **les appareils dans le socle** | un navigateur s'inscrit une fois, et chaque compte qui l'active s'y rattache ; changer de compte n'en détache aucun. Une notification d'essai part du socle, chiffrée, avec son texte et son lien |
| 3 — **la trace** | les dernières notifications de chaque compte, dans le socle, lues ou non ; un toucher ouvre la page, ou dit qu'un autre compte est ouvert |
| 4 — **les gestes** | l'inventaire passe du courrier à la notification ; *Mes tâches* notifie ce qui y entre ; l'article de blog notifie |
| 5 — **le courrier par le webhook** | l'arrivée d'un courrier notifie le destinataire sans abonnement JMAP ; l'ancien chemin et le relais retirés |
| 6 — **en ligne et recette** | sur un téléphone Android et un ordinateur, deux comptes dans le même Chrome : chacun reçoit les siennes ; recevoir après huit jours sans ouvrir la plateforme |

## 6. Hors de ce chantier

- **iOS** (Sadik, 29 oct.).
- Les **applications mobiles natives** (FCM) : le chantier vise le
  navigateur et l'application installée depuis le navigateur.
- La **messagerie instantanée** (0.95, arrêtée).
