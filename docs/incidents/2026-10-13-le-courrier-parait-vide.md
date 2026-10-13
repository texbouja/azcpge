# 2026-10-13 — Le courrier paraît vide

**Aux heures de cours, le courrier s'ouvrait sur « Aucun message trouvé »**,
et *Fichiers* affichait une erreur : Stalwart refusait une partie des
requêtes d'un compte, sans être en panne.

| | |
| --- | --- |
| Service touché | le courrier et *Fichiers* du socle, pour tout compte, aux heures de pointe ; Stalwart lui-même sain |
| Durée | depuis le 12 oct. au matin (le premier jour de cours suivi) ; corrigé le 13 oct. vers 9 h 55 |
| Cause | Stalwart n'accepte que 4 requêtes simultanées par compte (`maxConcurrentRequests`) ; l'ouverture du courrier en lance une douzaine d'un coup |
| Données perdues | aucune — une requête refusée l'est avant de rien exécuter |

---

## 1. Ce qui se voyait

L'exploitant, au téléphone : *Fichiers* affichait
`Request failed: 400 — … maxConcurrentRequests`, puis le courrier
« se cherchait » et finissait sur « Aucun message trouvé », avec
« Connexion perdue. Tentative de reconnexion… ». Les autres modules
fonctionnaient.

## 2. Le diagnostic

- **Stalwart était sain** : conteneur en bonne santé, IMAP, SMTP, JMAP
  répondaient ; d'autres comptes travaillaient.
- **Le refus** : 400 `urn:ietf:params:jmap:error:limit`, `limit:
  maxConcurrentRequests`. Stalwart annonce `maxConcurrentRequests: 4`.
- **Le journal de nginx** : des rafales de plusieurs centaines de requêtes
  JMAP par minute, dont des centaines refusées — **pour d'autres comptes
  aussi** : le 12, trois adresses entre 8 h et 10 h (750 refus). Les refus :
  0 le samedi 10, 27 le dimanche 11, 796 le lundi 12, 501 le 13 avant 10 h.
  Ils suivent les heures de cours, pas un déploiement.
- *Rectifié le 13 au soir* : l'adresse 169.58.239.245, comptée d'abord
  comme un autre usager refusé à 9 h 41, est celle de la machine elle-même —
  les épreuves de l'agent. Les refus du 13 au matin sont ceux de
  l'exploitant seul ; ceux du 12, d'usagers réels.
- **L'épreuve** : un onglet qui ouvre le courrier lance **une douzaine de
  requêtes à la fois**. Sur une petite boîte, Stalwart répond si vite
  qu'elles ne se chevauchent pas — huit en parallèle passent toutes. Quand il
  ralentit (une grosse boîte, l'heure de pointe), elles se chevauchent : au
  delà de quatre, refusées ; le client reprend trois fois en moins de deux
  secondes, les reprises se heurtent entre elles, s'épuisent, et la liste
  reste vide.

**Pistes écartées.**
- *Stalwart en panne* : tout répondait.
- *Les flux d'événements tiennent des places* : éprouvé — avec deux ou trois
  flux ouverts, quatre requêtes passent toutes. Ils ne comptent pas.
- *Trop d'onglets* : deux seulement chez l'exploitant ; un onglet seul suffit
  à déclencher les refus.
- *Une connexion à Stalwart qui fuit dans le relais* : aucune connexion
  établie ne restait ouverte vers Stalwart.

## 3. Ce qui a été fait

**Le client JMAP ne fait plus partir, par onglet, plus de requêtes que la
session n'en annonce** (`lib/jmap/limiteur.ts`) : les autres attendent leur
tour, dans l'ordre. Les reprises patientent davantage (quatre, jusqu'à
2–4 s), pour les chevauchements qui viennent d'ailleurs.

Épreuve en ligne, compte de recette : ouvrir le courrier, dix refus avant,
**aucun** après, trois fois de suite.

**Le plafond de Stalwart relevé à 16** (`Jmap.maxConcurrentRequests`),
par l'exploitant, l'après-midi du 13 : d'autres requêtes du même compte
prennent des places que l'onglet ne voit pas — un autre onglet, un autre
appareil, les appels que le socle fait au nom de l'utilisateur à chaque page,
une page rechargée dont les requêtes courent encore. **La mise à jour seule
ne fait rien** : Stalwart annonçait toujours 4 ; c'est l'action
`ReloadSettings` qui l'applique (comme `UpdateApps` pour le dashboard).

Épreuve après, compte de recette, requêtes envoyées sans plafond de
navigateur : 16 et 32 simultanées passent (une limite sur 32) ; au-delà de 48
d'un coup, c'est la limite de **débit** de Stalwart qui répond (429) — un
autre garde-fou, que l'usage n'approche pas. Entre 10 h et 16 h, aucun refus
pour un usager réel.

## 4. Ce qui reste ouvert

Rien. Les onglets ouverts avant le correctif gardent l'ancien code jusqu'à
leur rechargement.

## 5. Ce qu'on en retient

- **Un refus de limite n'est pas une panne** : le serveur va bien, c'est la
  charge qui le révèle — chercher dans le journal *qui* est refusé, et
  *quand*.
- **Un plafond de chevauchement ne se voit qu'avec de la lenteur** : une
  épreuve sur une boîte vide passe toujours.

## 6. La part de l'agent

Une épreuve a été lue comme le refus d'un autre usager : l'adresse était
celle de la machine. Avant de compter une adresse, savoir laquelle est la
sienne.


Le plafond de 4 était connu du code amont, qui le contournait par des
reprises ; il n'avait pas été mesuré contre la charge d'un jour de cours.
Le premier diagnostic a d'abord cherché du côté des onglets de
l'exploitant, avant que le journal montre d'autres comptes refusés.
