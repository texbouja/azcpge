# 2026-10-14 — Les fichiers tardent, les invitations périment

**Ouvrir ou enregistrer un document de l'éditeur Markdown prenait parfois
plusieurs secondes ; un élève invité trouvait son lien « expiré ».** Une
seule cause aux deux : la lecture et l'écriture des fichiers de Stalwart,
qui vivent au stockage d'objets depuis le 10 oct. (0.10.7).

| | |
| --- | --- |
| Service touché | tout ce qui lit ou écrit le contenu d'un fichier ou d'un message : éditeurs, *Fichiers*, pièces, envois de courrier (invitations comprises) ; les listes et l'annuaire, non |
| Durée | depuis le 10 oct. ; la lenteur du stockage n'est pas corrigée, l'invitation l'est le 14 oct. |
| Cause | le stockage d'objets répond en quelques centaines de millisecondes au mieux, en plusieurs secondes souvent, jusqu'à près d'une minute |
| Données perdues | aucune |

---

## 1. Ce qui se voyait

- L'exploitant : « ouvrir ou enregistrer dans Markdown est très lent ».
- Un élève, invité depuis deux comptes : « l'invitation est périmée ».

## 2. Le diagnostic

- **La machine était au repos** : charge 0,4, Stalwart à 0 % de CPU.
- **Stalwart répond vite à tout ce qui n'est pas un contenu**, mesuré sous
  le compte des tâches : session 44 ms, liste de 171 nœuds 10 ms, requêtes
  d'annuaire 10–13 ms.
- **Le contenu d'un fichier, non** : 19 petits fichiers (< 300 Ko) lus un à
  un — médiane 363 ms, 9ᵉ décile 4,5 s, maximum 6,6 s.
- **Le stockage lui-même** : lue directement par restic, la configuration
  du dépôt de sauvegarde (quelques objets) prend de 2 à 53 s, démarrage du
  conteneur compris (~1–2 s) ; le réseau vers son point d'accès est à 2 ms.
- **Repris l'après-midi, à part de la plateforme** (Sadik doutait du
  stockage) — un client S3 minimal, signé à la main, depuis la machine :
  - le chemin réseau est hors de cause : poignée TLS complète en 12–25 ms,
    de la machine comme d'un conteneur, en IPv4 ;
  - les métadonnées sont rapides (HEAD 5 ms, LIST 20–65 ms) ; **le contenu
    ne l'est pas** : un petit fichier, 50–175 ms en médiane, 300–450 ms au
    9ᵉ décile, jusqu'à 2–3 s ; une écriture de 20 Ko, 150 ms (450 au
    9ᵉ décile) ; 16 Mo/s sur un fichier de 5 Mo ; en parallèle, 40 lectures
    en 0,4 s ;
  - les 642 objets de l'espace lus un à un : **91 à 154 s** ; l'export de
    Stalwart, même travail : 172 à 239 s — son client ajoute un facteur
    1,5 à 2, le stockage fait le reste ;
  - restic : 2–5,5 s l'après-midi, 2–53 s le matin — le stockage varie
    avec l'heure ;
  - curiosité : une connexion gardée y est plus lente qu'une connexion
    neuve (moyenne 239 ms contre 141).

  **Le stockage n'est pas en panne** : c'est un stockage d'objets ordinaire,
  dont chaque lecture coûte 30 à 60 fois celle du disque (3 ms), avec des
  pointes de plusieurs secondes aux heures chargées. Pour des sauvegardes,
  c'est indifférent ; pour des fichiers servis à l'écran par un serveur
  sans cache, non. La part de notre côté — le client S3 de Stalwart,
  séquentiel, et ses reprises — aggrave sans être la cause.
- Stalwart 0.16 **ne garde aucun contenu en cache** : ses caches portent les
  métadonnées, l'annuaire, les jetons, le DNS (documentation du 3 oct. 2026).
  Chaque ouverture relit le fichier au stockage.
- **L'invitation** : le 14 oct., de 10 h 10 à 10 h 12 (heure du Maroc, UTC), trois envois
  abandonnés par le navigateur (499) puis un abouti. Le serveur menait
  chaque envoi abandonné à son terme ; chaque envoi annulait le lien du
  précédent (0.18). L'élève a ouvert un courrier antérieur au dernier.
- Au passage : à 7 h 59, un envoi refusé par le serveur de courrier
  (`451 4.3.5 Unable to accept message at this time`) — même origine
  probable, un dépôt du message qui n'aboutit pas à temps.

## 3. Ce qui est fait

- **Relancer dans l'heure renvoie le même lien** (0.15.4) : un envoi lent
  relancé, ou deux expéditeurs à la fois, ne périment plus le premier
  courrier ; la page d'un lien périmé renvoie au dernier courrier reçu.
- Pour l'élève en cause : le lien du **dernier** courrier est vivant
  jusqu'au 21 oct.

## 4. Ce qui reste — une décision

La lenteur des fichiers ne se corrige pas dans le socle : elle est au
stockage. Trois voies, à trancher par l'exploitant :

1. **Rendre les fichiers au disque de la machine** (le retour prévu par
   `stalwart-fichiers-vers-s3.sh`), le stockage d'objets ne gardant que les
   sauvegardes chiffrées, que la lenteur ne gêne pas. Disque à 42 %.
2. **Un autre fournisseur, ou une autre région**, plus rapide — à mesurer
   avant d'y passer.
3. **Garder**, en acceptant des ouvertures de plusieurs secondes aux
   mauvais moments.

## 5. Erreurs de l'agent

Aucune dans le passage au stockage d'objets lui-même ; mais son relevé
(0.10.7, lot 4) n'a mesuré que l'aller et retour d'un seul fichier, pas la
latence sous usage, et l'import avait déjà pris trois minutes contre moins
d'une sur la copie — un signe qui aurait dû faire mesurer.
