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

**L'écran ne porte pas de nom dans l'interface** (Sadik, 2 nov.) : ni titre,
ni entrée de menu nommée ; le logo du centre y mène, et le bandeau dit
assez où l'on est. *Mur* était une image — celui des réseaux sociaux —, pas
notre module d'annonces. Dans le code et les plans, il s'appelle
**l'accueil** (`/accueil`), et ce qu'il fait défiler, **le fil**.

## 2. Ce que l'écran est

| | |
| --- | --- |
| où | `/accueil`, hors de tout module ; le **logo du centre**, en tête du rail, y mène |
| au téléphone | le rail n'y est pas : une icône *maison*, dans la barre du haut, à côté de la cloche |
| à la connexion | l'accueil s'ouvre (Sadik, 2 nov.) ; le dernier écran ne se rouvre plus à la connexion |
| en haut | **le bandeau** : la personne |
| dessous | **le fil** : ce qui la concerne, du plus récent au plus ancien, sur **sept jours** |

## 3. Le bandeau

Une bande aux couleurs du centre (ses jetons de thème, clair et sombre),
qui montre des **données**, pas des phrases (AGENTS.md, *L'écran ne
commente pas*) — ce que Sadik a retenu, et rien d'autre :

- **une vignette pour la photo** — vide pour l'heure, les initiales à la
  place ; la gestion des photos viendra plus tard ;
- **le nom** ;
- **le statut** : élève, professeur, direction, scolarité… ;
- **la ou les classes** ;
- **un bouton Paramètres**, qui les ouvre.

## 4. Le fil

Chaque entrée est une carte : qui, quoi, quand (heure murale du centre),
et le lien vers la chose elle-même. Le fil **montre et mène** — on ne
commente ni n'aime depuis lui (Sadik, 2 nov.) ; il ne duplique aucun écran.

| source | pour qui | ce qui remonte | d'où |
| --- | --- | --- | --- |
| tâches du jour | professeurs, colleurs | appels, cahiers, évaluations à saisir | Mes tâches (`/api/sis/taches`) |
| messages | tous | courriers non lus de la boîte de réception — le courrier seul, en attendant le retour des Discussions | JMAP, depuis le navigateur |
| publications du LMS | tous | les nouvelles publications qu'on peut lire | `peutLire` (0.20.7 compris) |
| Mur | tous | les annonces nouvelles qu'on peut lire | `lisiblesPar` |
| tâche du jour, évaluations | élèves | DS et colles du jour, devoirs à rendre, notes publiées | Mon bulletin, devoirs, mes colles |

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

Toutes tranchées par Sadik le 2 nov. :

| | |
| --- | --- |
| le nom | aucun dans l'interface (§ 1) |
| la connexion | elle mène à l'accueil |
| au téléphone | une icône *maison* à côté de la cloche |
| les messages | le courrier seul, en attendant les Discussions |
| la tâche du jour d'un élève | DS et colles du jour, devoirs à rendre |
| le bandeau | vignette de photo, nom, statut, classes, bouton Paramètres |
| réagir depuis le fil | non : le fil mène |
| la fenêtre | sept jours |
