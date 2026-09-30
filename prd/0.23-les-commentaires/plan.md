# 0.23 — Les commentaires

## 1. Le besoin

« La possibilité de placer des commentaires », partout où c'est possible,
sur **une même fonction, robuste et polyvalente** (draft). Deux usages
nommés, qui n'ont pas la même forme :

- **la discussion** — un professeur commente un document qu'un collègue a
  publié ; ce qu'il écrit se lit par tous ceux qui lisent le document ;
- **la réclamation** — un élève conteste une absence ou une note ; ce qu'il
  écrit ne se lit que par lui et par qui peut y répondre, et la réclamation
  attend une réponse.

Aujourd'hui rien de tel n'existe. La seule demande en place, la
**rectification** d'une note (0.04), va du professeur vers la scolarité, et
porte une valeur proposée : ce n'est pas un commentaire, elle reste ce
qu'elle est.

## 2. Une fonction, deux formes

**Un fil** est attaché à **un objet** du centre — une publication du LMS,
une note, une absence, une évaluation de colle. Il porte des **messages**,
dans l'ordre où ils sont écrits. Ce qui change d'un usage à l'autre tient
en deux propriétés du fil, jamais en deux mécanismes :

| | discussion | réclamation |
| --- | --- | --- |
| qui lit | quiconque lit l'objet | l'auteur, et ceux qui répondent de l'objet |
| qui écrit | quiconque lit l'objet et y a droit (§ 4) | l'auteur et ceux qui répondent |
| un état | non | **ouverte**, puis **close** (réponse donnée) |
| un avis | à l'auteur de l'objet | à ceux qui répondent ; à l'élève, à la réponse |

**La lecture ne se décide jamais dans le fil** : elle se déduit de l'objet,
par les règles qui le gardent déjà — le partage d'une publication (0.20),
la portée d'une note ou d'une absence (0.04, 0.03.1), le colleur d'une
colle (0.22). Un fil ne peut pas montrer à quelqu'un ce que l'objet lui
cache.

## 3. Où il se pose, d'abord

| objet | forme | qui répond | lot |
| --- | --- | --- | --- |
| publication du LMS (cours, espace commun, activité) | discussion | — (l'auteur de la publication est avisé) | 2 |
| absence d'un élève | réclamation | la scolarité | 3 |
| note de DS d'un élève | réclamation | le professeur de la matière, puis la scolarité | 3 |
| évaluation de colle d'un élève | réclamation | le colleur | 4 |

D'autres objets suivront par la même fonction (une planche, un conseil) ;
ils ne sont pas de ce chantier.

## 4. Ce qu'on écrit

- **Du texte**, tel que l'auteur l'a écrit (AGENTS.md, « Données et
  présentation ») — Markdown, formules comprises, rendu à l'affichage ; ni
  pièce jointe ni image dans ce chantier.
- **Un message se corrige** par son auteur tant que personne n'a répondu
  après lui ; ensuite il reste, et la correction se dit (« modifié »).
- **Un message ne s'efface pas** : il se **masque**, par son auteur ou par
  la scolarité (modération), et le fil garde la trace qu'il y en avait un.
- **L'élève n'ouvre pas de discussion** sur une publication de ses
  professeurs dans ce chantier : il y lit, il y réclame. À trancher (§ 9).

## 5. La réclamation

- **Une seule ouverte à la fois** par objet et par élève : la seconde
  s'ajoute au fil ouvert.
- **Elle se clôt par qui répond**, avec son dernier message ; l'élève peut
  la rouvrir une fois, s'il répond après la clôture.
- **Elle ne décide rien.** Changer une note passe toujours par la
  rectification (0.04) ou la saisie ; justifier une absence, par l'écran
  *Absences*. La réclamation y renvoie d'un lien, elle ne s'y substitue pas.
- **Un écran « À traiter »** pour qui répond : les réclamations ouvertes qui
  l'attendent, la plus ancienne en tête (comme *À arbitrer* dans *Saisie*).

## 6. Les avis

Le courrier est le porteur de notification du SIS (0.04.2) : un avis part
**de l'adresse de qui écrit**, comme tout courrier du SIS et du LMS, vers
qui doit le lire — l'auteur de la publication, ceux qui répondent, l'élève
à la réponse. Pas un avis par message dans une discussion animée : **un par
fil et par heure** au plus, pour un même destinataire.

## 7. En base

- `fils` — l'objet (`nature` + identifiant), la forme (`discussion` |
  `reclamation`), l'état (`ouverte` | `close`, pour une réclamation),
  l'auteur de la réclamation, les dates.
- `fils_messages` — le fil, l'auteur, le texte tel qu'écrit, les dates
  d'écriture et de correction, le masquage (qui, quand).
- Pas de clé étrangère vers l'objet : les objets vivent dans plusieurs
  tables, et un fil survit à la correction de son objet. La lecture le
  retrouve par sa nature.

## 8. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — le fil | les tables ; la fonction commune — lire un fil selon l'objet, écrire, corriger, masquer ; ses épreuves |
| 2 — la discussion d'une publication | sous une publication du LMS, le fil de ses lecteurs ; l'avis à l'auteur |
| 3 — la réclamation d'une absence ou d'une note | depuis *Ma fiche*, l'élève réclame ; *À traiter* pour la scolarité et le professeur ; l'avis ; la clôture |
| 4 — la réclamation d'une colle | depuis le rapport ou *Mes colles*, l'élève réclame ; le colleur répond |
| 5 — recette | un compte de chaque rôle, téléphone et poste |

## 9. À trancher

1. **L'élève dans les discussions** : lit-il seulement les discussions des
   publications de ses cours, ou peut-il y écrire (une question sur un
   document) ? Proposé : il lit, il n'écrit pas — sa voix est la
   réclamation.
2. **La discussion entre professeurs** : visible des élèves lecteurs de la
   publication, ou réservée aux professeurs ? Proposé : un fil **des
   professeurs** sur une publication destinée aux élèves ; un fil de tous
   sur un espace commun.
3. **Qui répond d'une note** : le professeur de la matière seul, ou aussi
   la scolarité ? Proposé : le professeur répond, la scolarité voit et peut
   répondre.
4. **Le délai de réclamation** : une absence ou une note se conteste-t-elle
   sans limite de temps, ou jusqu'à une échéance (le conseil du trimestre,
   un nombre de jours) ?
5. **La modération** : la scolarité masque-t-elle un message dans tous les
   fils, ou seulement dans les réclamations ?
