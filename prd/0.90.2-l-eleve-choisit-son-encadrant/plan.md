# 0.90.2 — L'élève choisit son encadrant

Le TIPE (0.90) donnait l'encadrement à la direction : elle cochait les
élèves dans la carte de chaque encadrant. Les professeurs n'en sont pas
contents (Sadik, 28 oct. 2026). **L'élève choisit désormais son encadrant,
et le professeur accepte.** Ce plan dit ce qui change dans 0.90 ; le reste
de 0.90 tient.

## 1. Le choix

**La liste.** L'élève choisit parmi **les professeurs des matières du TIPE
(Maths, Physique) qui enseignent dans son niveau** cette année, lus dans
les affectations : un élève de MP1 voit les professeurs de Maths et de
Physique de MP*, MP1 et MP2. Un professeur affecté dans deux niveaux paraît
dans les deux listes. Chaque nom porte sa matière, et le nombre d'élèves
qu'il encadre déjà. **Pas de plafond.**

**La demande.** Choisir un encadrant, c'est **le lui demander**. La demande
attend sa réponse :

- **acceptée**, l'élève passe sous lui, dans sa matière ; son dossier suit
  (0.90 § 4) ;
- **refusée**, elle se ferme ; l'élève en fait une autre.

Une seule demande ouverte par élève. L'élève la retire tant qu'elle
attend ; en choisir une autre retire la première. Un élève déjà encadré
peut demander un autre encadrant : il garde le sien jusqu'à l'acceptation.

**La date.** Le choix est libre **jusqu'à la clôture de la première
échéance du concours** de la classe (l'Étape 1 SCEI, où l'élève déclare
son encadrant sur le portail) ; ensuite, plus de demande, la direction
seule déplace. Une classe sans échéance du concours (les MPSI) garde le
choix ouvert. Lecture de l'agent (journal), à confirmer.

## 2. Ce qui change dans 0.90

| où | avant | désormais |
| --- | --- | --- |
| **la carte de l'élève** (*Suivi des élèves*) | *Demander un changement de matière* | **Encadrant** : la liste du niveau ; la demande en attente, *Retirer* ; fermé après la date |
| **le suivi de l'encadrant** | ses élèves | ses élèves, et **les demandes qu'il reçoit** : *Accepter*, *Refuser* |
| **Encadrement** (direction) | les encadrants par défaut de chaque classe, et ceux qu'elle ajoute | **les professeurs de Maths et Physique de chaque niveau** ; plus d'ajout ; elle déplace et décoche, comme avant ; une demande se signale sur la carte du professeur demandé |
| **trancher** (direction) | la demande de changement de matière | la demande d'encadrant, au besoin (un professeur absent) |
| **les avis** (0.04.2) | la demande va à la direction | la demande va **au professeur demandé** ; la réponse, à l'élève |
| **les droits** | | le professeur **répond** aux demandes qui lui sont faites : une action `repondre` de l'écran *Suivi*, au rôle `tutor` ; la route vérifie que la demande est à lui |
| **les encadrants ajoutés** (`tipe_encadrants`) | lus | plus lus ; la table, vide en ligne, s'efface après la bascule |

**L'appel ne change pas** (0.90, lot 5) : une feuille par encadrant qui a
des élèves dans la classe, et *Sans encadrant*, tenue par les professeurs
de Maths et Physique de la classe.

## 3. Les lots

1. **La base** — `tipe_demandes.encadrant_id` (le professeur demandé), et
   l'action `repondre` pour `tutor`. Additive, passée avant la bascule.
2. **Le choix et la réponse** — `lib/sis/tipe-*` : la liste du niveau, la
   date, demander, retirer, répondre ; l'encadrement de la direction sans
   l'ajout ; les avis.
3. **Les écrans** — la carte de l'élève, le suivi de l'encadrant,
   *Encadrement* ; vérifiés sur un téléphone.
4. **En ligne** — bascule ; recette (un élève demande, le professeur
   accepte, le dossier suit) ; puis `tipe_encadrants` effacée, à part.

## 4. Ce qu'on ne fait pas

- **Un plafond** par encadrant.
- **Les binômes** : un dossier par élève (0.90, journal du 23 oct.).
- **Un professeur hors Maths et Physique**, ou hors du niveau : la
  direction ne l'ajoute plus.
