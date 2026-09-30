# 0.23 — Les commentaires

## 1. Le besoin

« La possibilité de placer des commentaires », partout où c'est possible,
sur **une même fonction, robuste et polyvalente** (draft). Deux usages
nommés, qui n'ont pas la même forme :

- **la discussion** — sous un document publié, ses lecteurs écrivent : un
  élève pose une question ou signale une coquille, un professeur commente
  le document d'un collègue ; ce qui s'écrit se lit par tous ceux qui
  lisent le document ;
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
| qui écrit | quiconque lit l'objet — élèves compris ; le superStaff lit seulement (§ 4) | l'élève et la scolarité |
| un état | non | **ouverte**, puis **close** par la scolarité, réponse donnée |
| un avis | à l'auteur de l'objet | à la scolarité ; à l'élève, à la réponse |
| qui modère | le créateur de la publication (ou de l'activité) | la scolarité |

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
| note de DS d'un élève | réclamation | la scolarité | 3 |
| évaluation de colle d'un élève | réclamation | la scolarité | 4 |

**Les professeurs discutent entre eux là où les élèves ne lisent pas** —
dans les activités et espaces communs réservés aux professeurs (0.20.1) :
un fil suit toujours la lecture de sa publication, il n'y a pas de fil
« des professeurs » caché sous une publication destinée aux élèves.

D'autres objets suivront par la même fonction (une planche, un conseil) ;
ils ne sont pas de ce chantier.

## 4. Ce qu'on écrit

- **Du texte**, tel que l'auteur l'a écrit (AGENTS.md, « Données et
  présentation ») : du **Markdown**, rendu à l'affichage, jamais en base.
- **Les mathématiques s'écrivent et se lisent** : `$…$` dans la ligne,
  `$$…$$` en bloc, rendues par **KaTeX** — comme dans le courrier et les
  planches. Un élève qui pose une question sur un exercice écrit la formule
  en cause ; sans rendu, le fil de mathématiques ne se lirait pas.
- Ni pièce jointe ni image dans ce chantier.
- **Un message se corrige** par son auteur tant que personne n'a répondu
  après lui ; ensuite il reste, et la correction se dit (« modifié »).
- **Un message ne s'efface pas** : il se **masque**, par son auteur ou par
  qui modère, et le fil garde la trace qu'il y en avait un.
- **Qui modère** (Sadik, 30 sept.) : dans le LMS, le **créateur** de la
  publication ou de l'activité, et lui seul — la scolarité n'a pas de LMS,
  et le superStaff y est un pur spectateur, qui lit sans écrire ni masquer ;
  dans le SIS, la **scolarité**, sur les réclamations.

## 5. La réclamation

- **Une seule ouverte à la fois** par objet et par élève : la seconde
  s'ajoute au fil ouvert.
- **Elle va à la scolarité**, et elle seule y répond : un professeur n'a
  aucun contact direct avec la saisie des notes. Si un élève s'adresse
  directement à son correcteur et que la note doit changer, le professeur
  passe par la rectification (0.04), comme aujourd'hui.
- **La scolarité la clôt**, une fois une réponse apportée. Close, elle ne
  se rouvre pas : une nouvelle réclamation s'ouvre si l'élève y tient.
- **Elle est tranchée avant le conseil de classe** (Sadik, 30 sept.) : elle
  s'ouvre jusqu'au conseil du trimestre de son objet, et le conseil ne se
  clôt pas tant qu'une réclamation de son trimestre reste ouverte — un
  refus nommé, désignant l'élève et l'objet, comme la note qui manque
  (règle 30).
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
| 3 — la réclamation d'une absence ou d'une note | depuis *Ma fiche*, l'élève réclame ; *À traiter* pour la scolarité ; l'avis ; la clôture ; la modération ; le conseil ne se clôt pas sur une réclamation ouverte |
| 4 — la réclamation d'une colle | depuis *Mes colles*, l'élève réclame ; la scolarité répond |
| 5 — recette | un compte de chaque rôle, téléphone et poste |

## 9. Tranché (Sadik, 30 sept.)

1. **L'élève commente les publications** : il pose des questions, signale
   des coquilles — sans quoi seul l'auteur commenterait son document.
2. **Pas de fil caché aux élèves** : les professeurs discutent entre eux
   dans les activités qui leur sont réservées, où aucun élève ne lit.
3. **Une réclamation de note va à la scolarité**, jamais au professeur ; un
   changement passé par le correcteur remonte par la rectification.
4. **La scolarité clôt la réclamation**, une réponse apportée.
5. **La modération** : la scolarité dans le SIS seulement (les
   réclamations) ; dans le LMS, le créateur de la publication ou de
   l'activité ; le superStaff y est spectateur.
6. **Le délai** : la réclamation est tranchée avant le conseil de classe.
7. **Toutes les réclamations vont à la scolarité**, celles des colles
   comprises.

Rien ne reste à trancher : le plan s'exécute.
