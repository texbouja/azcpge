# 0.95 — Rapport : ce que le chantier a buté, au regard des objectifs

*29 oct. 2026, après l'arrêt du chantier. Le plan dit ce qu'on voulait
faire, le journal ce qui s'est passé au jour le jour ; ce rapport reprend
les obstacles rencontrés, rangés par objectif, pour préparer la reprise.*

## Les objectifs, tels que Sadik les pose

1. **Une alternative à WhatsApp**, que les usagers adoptent : élèves,
   professeurs et administration y sont aujourd'hui, à tous les niveaux.
   Une messagerie trop bridée par rapport à WhatsApp ne les retiendra pas.
2. **Intégrée à la plateforme** : la plateforme y parle d'elle-même. Un
   exemple : un compte du centre écrit à un professeur pour lui rappeler
   de faire l'appel. Le courrier ne convient pas à ces messages : leur
   intérêt s'éteint avec le moment du rappel, et ils encombrent les boîtes.
3. **Des notifications natives**, quel que soit le système : iPhone,
   Android, ordinateur.

## Ce qui a marché

Ces acquis valent pour toute reprise sur Matrix :

- **L'identité** : Synapse et MAS s'ouvrent par l'OIDC du socle, sans mot
  de passe à eux. Un compte naît à l'invitation, comme celui du courrier.
- **Les groupes Stalwart reconduits en salons** : promotions, niveaux,
  professeurs, matière-niveau, direction. Au total 239 comptes et 47
  salons, alignés chaque nuit, et un second passage ne change rien.
- **Les mathématiques** : KaTeX dans Element, au téléphone comme au
  bureau.
- **Fermé au dehors** : ni fédération, ni appel vers un tiers, contrôlé
  sous un bloqueur.
- **La garde** : la base et les médias entrent dans la sauvegarde de la
  nuit et dans l'épreuve du mois.

## Objectif 3 — les notifications natives : l'obstacle principal

| où | ce qui bloque |
| --- | --- |
| **iPhone, application native** | Apple ne délivre une notification qu'avec la clé APNs de l'éditeur de l'application. Pour Element X, seul Element la détient : les notifications passent forcément par sa passerelle, `matrix.org/_matrix/push/v1/notify` (lu dans le code d'Element X). Le format est `event_id_only` : le texte ne sort pas, mais Element et Apple voient qu'un compte reçoit un message, dans quel salon, à quelle heure. C'est contraire à la règle « aucun mouchard », et seul toi peux en décider. |
| **iPhone, web** | La seule voie sans application est la page ajoutée à l'écran d'accueil (iOS 16.4 et plus), par Web Push. Le relais VAPID du socle (0.04.3) ne tient pas : les abonnements se désactivent seuls. Et il ne sert que le courrier. |
| **Element dans le socle** | Un cadre d'une autre origine ne peut pas demander au navigateur la permission de notifier. Element encadré dans le socle ne notifie donc jamais. |
| **Notre serveur** | Le pare-feu de sortie interdit à Synapse de joindre une passerelle, quelle qu'elle soit. Toute notification native suppose une sortie ouverte, au moins vers une adresse. |
| **Android** | Element X sait passer par UnifiedPush, avec un serveur ntfy à nous et sans tiers. **Non éprouvé.** |

**Ce qu'il faut retenir.** Sur iPhone, une notification native exige soit
un tiers (la passerelle de l'éditeur de l'application), soit une
application web installée, avec un Web Push fiable. Nous n'avons ni l'un
ni l'autre aujourd'hui. Ce n'est pas propre à Matrix : toute messagerie,
celle du socle comprise, rencontrera le même obstacle.

## Objectif 2 — l'intégration à la plateforme

- **La plateforme qui écrit.** FOUNDATIONS le prévoit déjà : une tâche
  sans personne derrière (un rappel) est une tâche du socle, qui agit au
  nom de `sisadmin@`, sans compte de service. Le chantier a buté
  exactement là. Le socle obtient bien de MAS un jeton au nom d'un compte
  (session personnelle), assez pour créer des salons et y faire entrer
  les membres. Mais Synapse v1.164 refuse qu'un tel jeton **envoie un
  message** : erreur 500, `Requester must have an access_token_id`. Le
  rappel « fais l'appel » n'était donc pas possible tel quel. Il
  faudrait un autre type de session (de compatibilité, ou OAuth
  ordinaire), à étudier dans la doc de MAS.
- **Des messages qui s'effacent.** L'objection faite au courrier vaut
  aussi pour une messagerie : un rappel de la veille n'a plus d'intérêt.
  Synapse connaît une rétention par salon (`m.room.retention`) : **non
  étudié**. Un salon de rappels par personne, à rétention courte, serait
  la forme à vérifier.
- **Element dans le socle.** L'encadrer a demandé de passer outre ses
  protections : interdiction d'être encadré (`X-Frame-Options`, CSP), ses
  thèmes, son écran de consentement, ses bandeaux, sa disposition au
  téléphone. Plusieurs de ces passages s'appuient sur des objets internes
  d'Element (`mxSettingsStore`, `mxToastStore`) ou sur ses noms de
  classes CSS, qu'une montée de version peut casser sans prévenir. Le
  résultat avait l'air du socle, mais reposait sur des appuis qu'aucune
  API ne garantit.
- **Le chemin inverse**, d'un message vers l'écran du SIS qui le
  concerne : un lien dans le message suffit. **Non éprouvé.**

## Objectif 1 — l'écart avec WhatsApp

| ce que WhatsApp donne | ce que le chantier donnait |
| --- | --- |
| notifications natives partout | aucune (voir plus haut) |
| une application de téléphone | Element Web, qui n'est pas fait pour un téléphone. Il replie sa liste de salons à rien, et il a fallu une navigation à deux écrans rajoutée par nous. Element X est complet, mais hors du socle, et ses notifications sur iPhone passent par un tiers. |
| le chiffrement, sans y penser | Dans Element, chiffrer impose la vérification de chaque nouvel appareil (« Confirmez votre identité numérique ») et une clé de récupération à garder : un mur pour des élèves sur plusieurs navigateurs. Le couper a demandé trois étages (le `.well-known`, un module Synapse, un refus nginx) et le retrait de bandeaux qu'Element affiche malgré tout. Or Element X est pensé autour du chiffrement. |
| les appels audio et vidéo | absents : il faudrait LiveKit, Element Call et des ports UDP ouverts |
| la connexion une fois pour toutes | même compte que le socle, sans écran de consentement. Acquis. |

Chaque écart pris à part se comble. Ensemble, ils dessinent une
messagerie moins commode que WhatsApp, ce qui va contre l'objectif 1.

## Ce qu'il faut trancher pour reprendre

1. **Un tiers pour les notifications de l'iPhone ?** Si non : seule reste
   l'application web installée, avec un Web Push à fiabiliser d'abord. Ce
   serait un chantier du socle, utile aussi au courrier et aux
   publications. Si oui : Element X devient la voie au téléphone,
   métadonnées vers Element et Apple.
2. **Le client** : Element X seul, hors du socle (complet, pas intégré),
   ou une messagerie propre au socle (intégrée, mais tout est à faire,
   les notifications d'abord).
3. **Le chiffrement** : avec Element X, le garder. Pour une messagerie du
   socle, la question ne se pose pas dans les mêmes termes.
4. **Les messages de la plateforme** : rappels et alertes dans la
   messagerie, au nom de `sisadmin@` ou du compte qui convient. À
   éprouver d'abord : un jeton du socle qui puisse envoyer un message, et
   une rétention courte.

L'ordre qui se dégage : les notifications d'abord. C'est le besoin que
tu dis essentiel, et c'est l'obstacle commun à toutes les voies. Les
résoudre pour le socle profiterait aussi aux publications, qui
aujourd'hui ne notifient pas.
