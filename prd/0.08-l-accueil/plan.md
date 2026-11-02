# 0.08 — L'accueil

**À discuter — rien n'est implémenté.**

Sadik, 2 nov. 2026 : « J'aimerais mettre en place un mur au sens de celui
des réseaux sociaux. Ce sera l'écran d'accueil après connexion. Il ne fait
partie d'aucun module et est accessible à tout moment à travers le logo du
centre en haut du rail. Il remonte les activités récentes de la plateforme
qui concernent l'utilisateur : tâche du jour, nouveaux messages, nouvelles
publications LMS ou Mur, évaluations pour les élèves. Un bandeau stylisé et
coloré contient les infos personnelles de l'utilisateur. »

## 1. Le nom

*Mur* est pris : c'est le module d'annonces du LMS (0.34), et ses
publications sont l'une des sources de ce fil. Deux écrans du même nom, dont
l'un remonte l'autre, se confondraient dans chaque phrase. Proposé :
**l'Accueil** — l'écran ; **le fil** — ce qu'il fait défiler.

## 2. Ce que l'écran est

| | |
| --- | --- |
| où | `/accueil`, hors de tout module ; le **logo du centre**, en tête du rail, y mène |
| au téléphone | le rail n'y est pas : le logo prend la tête de la barre du haut (à trancher, § 7) |
| à la connexion | l'Accueil s'ouvre — voir § 7 : la plateforme rouvre aujourd'hui le dernier écran |
| en haut | **le bandeau** : la personne |
| dessous | **le fil** : ce qui la concerne, du plus récent au plus ancien, sur une fenêtre de jours |

## 3. Le bandeau

Une bande aux couleurs du centre (ses jetons de thème, clair et sombre),
qui montre des **données**, pas des phrases (AGENTS.md, *L'écran ne
commente pas*) :

- l'avatar, le prénom et le nom ;
- ce que la personne est : sa classe (élève), ses matières et classes
  (professeur), sa fonction (direction, scolarité) ;
- l'année scolaire, la date du jour au fuseau du centre ;
- quelques compteurs qui mènent quelque part : messages non lus, tâches du
  jour, publications nouvelles.

## 4. Le fil

Chaque entrée est une carte : qui, quoi, quand (heure murale du centre),
et le lien vers la chose elle-même. Le fil **montre et mène** ; il ne
duplique aucun écran.

| source | pour qui | ce qui remonte | d'où |
| --- | --- | --- | --- |
| tâches du jour | professeurs, colleurs | appels, cahiers, évaluations à saisir | Mes tâches (`/api/sis/taches`) |
| messages | tous | courriers non lus de la boîte de réception | JMAP, depuis le navigateur |
| publications du LMS | tous | les nouvelles publications qu'on peut lire | `peutLire` (0.20.7 compris) |
| Mur | tous | les annonces nouvelles qu'on peut lire | `lisiblesPar` |
| évaluations | élèves | notes publiées, DS et colles du jour | Mon bulletin, devoirs, mes colles |

**Les droits ne s'écrivent pas deux fois** : chaque source lit par la règle
de son module. Une publication fermée à la direction (0.20.7) ne remonte
pas chez elle ; une annonce retirée disparaît du fil.

## 5. Comment il se compose

**À la lecture, par sources** : une route `/api/accueil` interroge chaque
source en parallèle, chacune bornée (une fenêtre de jours, un nombre
d'entrées), et rend des entrées de même forme — `{ genre, quand, titre,
auteur, lien }`. Le courrier reste dans le navigateur, qui tient déjà sa
session JMAP : le fil l'y fusionne.

**Chemin écarté — un journal d'événements écrit à l'émission.** Il
recopierait ce que chaque module tient déjà (AGENTS.md : aucune valeur
recopiée d'une autre ligne), devrait suivre chaque retrait et chaque droit
changé, et partirait vide.

**Chemin écarté — la cloche comme fil.** Elle ne garde que ce qui a été
poussé, surtout aux élèves, 50 au plus ; un professeur n'y trouverait
presque rien.

**Nouveau depuis la dernière visite** : un trait dans le fil, à l'heure de
la visite précédente, gardée dans les réglages du compte.

## 6. Les lots

1. **L'écran et ses portes** : `/accueil`, le logo du rail, l'entrée au
   téléphone, l'ouverture à la connexion.
2. **Le bandeau**.
3. **Le fil, côté serveur** : la route, une source à la fois — publications,
   Mur, tâches, évaluations.
4. **Le courrier**, fusionné dans le navigateur.
5. **La dernière visite**, le chargement des entrées plus anciennes.
6. **L'épreuve** : élève, professeur, direction ; au bureau et au téléphone.

## 7. Les questions

1. **Le nom** : *Accueil* (§ 1) ?
2. **La connexion** : la plateforme rouvre le dernier écran (4 oct.).
   Proposé : la connexion mène à l'Accueil ; le dernier écran se rouvre
   encore au rechargement d'un onglet.
3. **Au téléphone** : le logo en tête de la barre du haut, ou une entrée
   *Accueil* en tête de la barre du bas ?
4. **Les messages** : le courrier seul, ou aussi les Discussions (0.95) et
   les réponses aux fils de commentaires ?
5. **La tâche du jour d'un élève** : ses DS et colles du jour, ses devoirs
   à rendre ?
6. **Le bandeau** : quelles informations, et faut-il une photo ?
7. **Réagir depuis le fil** (commenter, aimer) comme un réseau social, ou
   seulement mener à la chose ? Proposé : mener, d'abord.
8. **La fenêtre** : sept jours ?
