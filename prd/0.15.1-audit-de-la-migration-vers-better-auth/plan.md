# 0.15.1 — Audit de la migration vers Better Auth

Sadik, 3 oct. 2026 (`draft.md`) : la migration de 0.15 a laissé des
séquelles que son plan n'avait pas prévues — le retour au premier plan qui
renvoyait à l'écran de connexion en est une. Auditer les points d'entrée,
la gestion de session et le stockage ; contrôler tout point sensible lié à
l'identité.

## 1. La méthode

Le socle a hérité de Bulwark une identité **à lui** : un cookie de session
par emplacement (`/api/auth/session`), un jeton de rafraîchissement
(`jmap_rt`), un contexte Stalwart (`jmap_stalwart_ctx`) que le navigateur
fait poser, et un mot de passe vérifié auprès de Stalwart. 0.15 a mis
Better Auth à la place pour **ce qu'il savait** — la connexion, le jeton
JMAP, les routes serveur (`getStalwartCredentials`) — sans retirer le
reste. L'audit relève, une à une, les routes et les chemins du client qui
parlent encore à cette identité-là, et ce qu'ils font en mode socle.

Relevé du 3 oct. : 24 appels du client à `/api/auth/session`, 24 à
`/api/auth/token`, et les routes `verify`, `totp-token-exchange`, `pair`,
`sso`, `impersonate`, `stalwart-context`, `session/activity`,
`session/slots`. Trois routes serveur lisaient encore les cookies de
Bulwark : `settings`, `plugin-approval-status`, `push/preview`.

## 2. Ce qui a mordu, corrigé

| | défaut | correction |
| --- | --- | --- |
| A1 | le garde de session lisait, à chaque retour au premier plan, le cookie de Bulwark — qui n'existe plus : un instant d'écran de connexion, la page démontée, la capture d'un scan perdue | le garde lit la session de Better Auth (0.27, 3 oct.) |
| A2 | **faille** — la synchronisation des réglages identifiait la personne par `jmap_stalwart_ctx`, posé au nom que le navigateur déclarait (un Bearer n'y est vérifié que dans sa forme) : **sans session, on lisait et réécrivait les réglages de n'importe qui**, la politique des contenus distants comprise. Éprouvé en ligne sur une adresse inexistante. L'approbation des greffons, même défaut | identité tirée de la session du socle ; `stalwart-context` n'écrit plus rien ; une assistance n'écrit pas les réglages (lot 1) |

## 3. Ce qui dort, à corriger

| | défaut | risque |
| --- | --- | --- |
| B1 | **la porte de Bulwark reste ouverte** : `POST /api/auth/session` connecte encore par mot de passe Stalwart — un mot de passe d'application, l'admin de secours ; *Ajouter un compte* montre l'ancien formulaire | le webmail sans TOTP ni bannissement du socle ; une identité qui coexiste avec l'autre (AGENTS.md : « basculement, pas coexistence ») |
| B2 | ces routes (`session`, `verify`, `totp-token-exchange`) vérifient le mot de passe **depuis le socle**, sans l'adresse du client : Stalwart compte l'échec au socle | cent mauvais mots de passe en un jour **bannissent le socle** auprès de Stalwart pour un jour — la plateforme tombe. Non éprouvé : l'épreuve serait la panne |
| B3 | **plusieurs comptes par navigateur** : Better Auth tient une session par navigateur ; la route du jeton ignore l'emplacement | un second compte ajouté prend la place du premier, dont le nom reste affiché |
| B4 | **voir comme et les autres onglets** : la session est un cookie partagé ; entrer dans « voir comme » dans un onglet change d'identité dans tous, sans qu'ils le sachent | un onglet montre le nom de l'admin et agit au nom de qui il regarde |
| B5 | **la durée de session** : 7 jours, renouvelée à l'usage, sans choix ni inactivité ; sous Bulwark, le défaut était le poste partagé (la session meurt avec le navigateur) et 30 min d'inactivité déconnectaient | sur un poste partagé — salle des professeurs, CDI — le suivant trouve la session du précédent |
| B6 | restes inertes : le battement d'activité frappe une route morte ; le client pose encore `stalwart-context` ; l'appairage par QR exige un `jmap_rt` qui n'existe plus (déjà caché : *Sécurité* du socle remplace l'écran de Bulwark) | du bruit ; rien qui ne casse |

## 4. Contrôlé, sain

La déconnexion (le jeton supprimé ferme la session de Better Auth) et sa
diffusion aux autres onglets ; le renouvellement du jeton JMAP ; les routes
serveur (la session du socle seule, par `getStalwartCredentials`) ; le
relais JMAP (rôles, mots de passe d'application, adresse du client) ; la
limite de débit et le bannissement du socle ; l'atelier par OIDC ;
l'invitation ; l'écran d'accueil après connexion ; *Sécurité* dans les
Paramètres ; `push/preview` (branche du socle). Le point positif de Sadik
— le dernier écran retenu — tient au stockage du navigateur, que la
migration n'a pas touché.

## 5. Tranché (Sadik, 3 oct.)

**La durée de session redevient celle de Bulwark** : une case *Rester
connecté* à la connexion, **décochée par défaut** — la session meurt avec le
navigateur ; cochée, trente jours. Et **trente minutes d'inactivité
déconnectent**, sauf *Rester connecté*.

## 6. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — la faille des réglages | A2 (fait, en ligne, éprouvé de l'extérieur) |
| 2 — la porte de Bulwark fermée | B1, B2 : en mode socle, les routes de connexion par mot de passe rendent 404 ; *Ajouter un compte* disparaît, l'ancien formulaire aussi |
| 3 — un compte par navigateur | B3 : le sélecteur de comptes ne propose plus d'en ajouter ; ce qui en restait d'un autre temps s'efface |
| 4 — voir comme entre onglets | B4 : entrer et sortir se disent aux autres onglets, qui se rechargent |
| 5 — la durée de session | B5 : *Rester connecté* ; trente minutes d'inactivité |
| 6 — les restes | B6 : le battement et `stalwart-context` ne partent plus en mode socle |
| 7 — recette | téléphone et poste ; une notification réellement reçue ; deux onglets ; la porte fermée, de l'extérieur |

## 7. Recette de l'agent (3 oct., en ligne)

Un compte jetable `superStaff` (détruit, recompté) ; téléphone émulé et
poste. 14 contrôles, tous passés :

| | |
| --- | --- |
| la porte fermée, de l'extérieur | `POST /api/auth/session`, `verify`, `totp-token-exchange`, `pair/create`, `GET impersonate` → 404 |
| la faille des réglages | sans session : 403 ; une session lit les siens (200), pas ceux d'un autre (403) |
| un compte par navigateur | *Ajouter un compte* absent du menu |
| poste partagé | cookie de session (meurt avec le navigateur) ; échéance à 30 min ; le battement la repousse ; l'échéance passée, le retour au premier plan mène à la connexion, qui dit « Votre session a expiré » |
| Rester connecté | cookie et échéance à 30 jours |
| voir comme entre onglets | l'autre onglet se recharge et montre le bandeau |

La mesure de l'échéance se fait en base, en UTC : la colonne est sans
fuseau, écrite en UTC par Better Auth ; lue depuis l'hôte (CEST), elle
semblait décalée de deux heures.

Reste : une notification réellement reçue sur un téléphone (0.15, lot 16) ;
la connexion Google, quand elle viendra (0.15, lot 13), devra dire le choix
*Rester connecté* — son retour passe par une redirection, sans en-tête.

## Clôture

**Clos le 7 nov. 2026.** Ce qui restait (« une notification réellement reçue sur un téléphone ; le choix « Rester connecté » pour Google, quand Google viendra ») : la notification reçue sur un téléphone était une recette, levée par Sadik ; « Rester connecté » pour Google ira au chantier qui ouvrira la connexion par Google.
