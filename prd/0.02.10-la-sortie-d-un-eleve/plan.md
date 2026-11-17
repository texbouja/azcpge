# 0.02.10 — La sortie d'un élève

Sadik, 17 nov. 2026 : « Il n'y a aucun moyen de désinscrire un élève dans
l'interface. » 0.02.2 l'avait écarté (« non demandé, et cela pose des
questions d'archive ») ; FOUNDATIONS (décision 9) en tenait le principe —
un départ ferme la connexion, pas les données — sans geste pour l'exercer.
Le statut `ancien` existait, aucun écran ne le posait.

## Les décisions de Sadik (17 nov.)

- **Deux cas, selon le bulletin.** « Un élève sans bulletin est
  complètement retiré de la base. Sinon son compte est fermé mais ses
  données restent dans la base. »
- **Un geste de la direction, et lui seul** — « volontairement, par un
  membre de la direction, avec l'avertissement adéquat sur les conséquences
  du geste ». La direction : `superStaff` et `admin`.
- **Une date de sortie et un motif** (démission, réorientation, exclusion,
  autre).

Un élève **a un bulletin** quand un conseil de classe clos l'a retenu (ses
notes gelées, ou sa ligne au conseil) ou qu'un lien de bulletin lui a été
tiré.

## Ce qui change

- Fiche d'un élève (*Inscriptions*), pour la direction : **Désinscrire**.
  La fenêtre dit d'abord le cas et ce qu'il emporte, en données : notes,
  absences, colles, groupes, compte. Date (aujourd'hui par défaut), motif,
  puis le bouton du cas — rouge, et nommé par ce qu'il fait.
- `GET /api/sis/personnes/[id]/sortie` : le bilan ;
  `POST` : le geste. Refusé à qui n'est pas de la direction.
- **Sans bulletin — l'effacement** (`lib/sis/sortie.ts`) : son compte
  Stalwart détruit (sa boîte avec), au nom de qui fait le geste ; son
  identité du socle (sessions, clés, TOTP, en cascade) ; puis, en une
  transaction, tout ce qui le nomme en base — inscription, notes, absences,
  colles, groupes, fils, TIPE, publics, réglages — et sa fiche. La trace
  garde le geste : qui, quand, l'élève, sa classe, le motif, la date.
- **Avec bulletin — la fermeture** : lot 2, avant le premier conseil (fin
  du T1). Le geste la refuse d'ici là, en le disant.

## Lots

1. Le bilan, l'effacement, la route, la fenêtre.
2. La sortie avec bulletin : statut `ancien`, date et motif gardés, compte
   fermé (identité bannie, sessions et mots de passe d'application retirés,
   groupes quittés), données gardées ; les listes du quotidien (appel,
   colles, groupes, rangs) ne le comptent plus ; sa fiche et ses bulletins
   se lisent dans une grille *Anciens*.
