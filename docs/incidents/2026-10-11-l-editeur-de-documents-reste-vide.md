# 2026-10-11 — L'éditeur de documents reste vide

**À sa mise en service, l'éditeur de documents (OnlyOffice) ne s'affichait
pas** chez l'exploitant : un cadre gris, sans erreur côté serveur. Il ne
démarrait pas chez quiconque utilise un bloqueur de pisteurs.

| | |
| --- | --- |
| Service touché | l'éditeur de documents, dans *Fichiers* — chez les usagers munis d'un bloqueur (Privacy Badger, uBlock…) |
| Durée | de la mise en service à la correction, le même jour |
| Cause | OnlyOffice 9.4.0 charge un module nommé `Analytics.js` (une enveloppe de Google Analytics) ; un bloqueur le coupe, et l'éditeur ne démarre pas sans lui |
| Données perdues | aucune |

---

## 1. Ce qui se voyait

Un document s'ouvrait dans *Fichiers* : le cadre de l'éditeur, son squelette
de chargement, puis plus rien. Ni le socle ni OnlyOffice ne journalisaient
d'erreur.

## 2. Le diagnostic

- **Côté serveur, tout allait bien** : le laissez-passer remis, le document
  lu par OnlyOffice, le verrou posé — chaque appel WOPI en 200. L'éditeur
  chargeait ses scripts, puis **n'ouvrait jamais sa connexion temps réel**.
- **Première hypothèse, fausse : la politique de contenu** posée le jour
  même sur l'adresse de l'éditeur. Retirée : même effet. Puis le pare-feu
  de sortie : hors de cause, l'éditeur joignait la plateforme.
- **Une page intérieure de l'éditeur chargée seule** (navigateur sans
  extension) ne montrait aucune violation — elle n'exécute presque rien
  sans document.
- **La console du navigateur de l'exploitant a tranché** :
  `GET …/web-apps/apps/common/Analytics.js net::ERR_FAILED`, rejet du
  *service worker*, et un script d'extension dans la pile. La requête
  n'atteignait pas nginx ; le serveur, interrogé directement, servait le
  fichier (200).

## 3. La cause

Les éditeurs d'OnlyOffice 9.4.0 déclarent un module `common/Analytics`
(RequireJS) — une enveloppe de Google Analytics, que les éditeurs
initialisent avec l'identifiant d'OnlyOffice écrit en dur. Un bloqueur
coupe tout fichier de ce nom ; RequireJS attend le module, et l'éditeur
reste sur son squelette. La même mécanique figure, inlinée, dans les
paquets mobiles et intégrés.

L'amont a retiré ce module après 9.4.0 (web-apps `48dcc5c`, « removed
Analytic module sources ») ; aucune version publiée ne le porte encore. La
documentation n'offre aucun réglage pour le couper.

## 4. Ce qui a été fait

Le script de démarrage du conteneur (`exploitation/onlyoffice/demarrer.sh`) :
l'alias du module pointe vers un module inerte au nom neutre ; l'adresse de
Google Analytics devient `analytics.invalid` partout où elle figure ; les
copies précompressées des fichiers touchés partent. Le préfixe de cache de
l'éditeur change à chaque démarrage : les navigateurs ne ressortent pas
l'ancien script.

## 5. Ce qu'on en retient

- **Éprouver avec un bloqueur actif** : c'est le navigateur réel d'une
  partie des usagers. Un fichier qu'un bloqueur coupe casse l'application
  chez eux, sans trace côté serveur.
- **Fouiller toute image tierce** avant de la dire posée : télémétrie,
  analytics, téléchargements au démarrage. Le même jour, OnlyOffice s'est
  révélé télécharger onze extensions depuis Internet à son premier
  démarrage, dont une qui chargeait aussi Google Analytics.

## 6. La part de l'agent

L'image a été posée et dite en service **sans être fouillée**, et sans être
éprouvée dans un navigateur — l'agent n'en a pas. La panne n'a été vue
qu'à la première ouverture par l'exploitant.

## 7. Ce qui reste ouvert

1. **Défaire le correctif** à la première version officielle d'OnlyOffice
   qui porte `48dcc5c` (`prd/0.50-onlyoffice/journal.md`).
2. La politique de contenu de l'adresse de l'éditeur, retirée pendant le
   diagnostic, à reposer.
