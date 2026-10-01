# 0.04.3 — Les notifications, consolidées

Suite directe de 0.04.2, qui inventoriait sans toucher au socle. Sadik,
1ᵉʳ oct. 2026 : retenir **le chemin Bulwark**, le consolider pour qu'il porte
les notifications du SIS et du LMS, monter Stalwart en v0.16.24, et
**héberger notre propre relais**.

## 1. Le chemin, tel qu'il est

Le SIS et le LMS notifient **par courrier** (0.04.2) : avis de commentaire
et de réclamation, rapports de colle, rappels d'appel et du cahier. Le
téléphone sonne par le chemin Bulwark :

1. le courrier arrive ; Stalwart pousse `EmailDelivery` à l'URL de
   l'abonnement — **le relais** ;
2. le relais réveille le navigateur par Web Push (VAPID) ;
3. le *service worker* lit le courrier (`/api/push/preview`) et affiche
   expéditeur et sujet — à défaut, « New mail ».

Un push ne porte aucun contenu applicatif (RFC 8620 § 7) : c'est le courrier
qui porte la notification, et le chemin qui la fait sonner.

## 2. Ce qui ne va pas (journal, 1ᵉʳ oct.)

| symptôme | cause |
| --- | --- |
| aucune notification reçue, jamais (boujaida.sadik@) | la chaîne casse entre Stalwart, le relais public et le service de push ; le relais public ne se laisse pas observer |
| l'activation échoue en rouge | Stalwart v0.16.19 jette la vérification d'un second abonnement créé dans la minute (corrigé en v0.16.24) |
| le spin ne s'arrête pas | aucune étape de l'activation n'a d'échéance ; l'attente de la vérification dure 75 s, muette |
| aucun retour clair | le succès ferme la fenêtre en silence ; l'échec affiche un message de développeur, en anglais |
| l'invite revient à chaque écran | « Plus tard » ne vit qu'en mémoire ; un refus dans le dialogue du téléphone n'est pas retenu |

## 3. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — Stalwart v0.16.24 | sauvegarde, montée, vérifications (session, envoi, CLI, rappels) |
| 2 — notre relais | le relais Bulwark, épinglé à un commit, dans un conteneur à nous ; clés VAPID dans `/opt/secrets` ; servi sous `az.mpstar.ma` ; le socle l'impose (`pushRelayUrl` verrouillé) ; ses journaux lisibles |
| 3 — l'invite | « Plus tard » tient sept jours ; un refus du téléphone vaut « Plus tard » ; jamais à chaque écran |
| 4 — l'activation | une échéance par étape, l'attente dite ; une notification d'essai au succès ; l'échec en français, avec sa raison ; l'état de l'appareil dans les réglages |
| 5 — le lien | un courrier du SIS ou du LMS porte son lien ; toucher la notification ouvre la réclamation, le cahier, la publication |
| 6 — recette | sur le téléphone de Sadik : activer, recevoir, toucher |

## 4. Ce qui reste à Sadik

- **L'exposition du relais** : sous `az.mpstar.ma`, par une route du socle
  (sans toucher nginx), ou sous un sous-domaine (DNS, certificat, nginx —
  des gestes `root`).
- **La recette réelle** : un navigateur sans tête ne reçoit pas de Web Push ;
  elle se fait sur un vrai téléphone.

## 5. Recette (1ᵉʳ oct., téléphone Android de Sadik, Chrome)

| étape | constaté |
| --- | --- |
| le téléphone s'inscrit à notre relais (« Réenregistrer ») | 13:42:37 |
| Stalwart envoie la vérification, le téléphone la lit | en moins d'une seconde — l'étape qui échouait |
| un avis du SIS arrive dans sa boîte (13:45:16) | Stalwart pousse au relais 0,4 s après, avec l'identifiant du message |
| le relais remet au service de push de Chrome | `forwarded ok` (334 ms) |
| le téléphone sonne | « Ça marche. Je viens de recevoir une notification » (Sadik) |

Les deux anciens appareils (`c5c299a8`, `baba4d38`), inscrits au relais
public, sont inconnus du nôtre : ils se révoquent depuis les réglages.
