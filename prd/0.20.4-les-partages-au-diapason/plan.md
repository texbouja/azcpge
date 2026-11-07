# 0.20.4 — Les partages au diapason

Sadik, 22 oct. 2026 : la publication « Proposition de DS », dans l'espace
commun `maths-mp`, se lit dans *Fichiers* par la direction, alors que le LMS
la lui refuse. Le problème est plus général que cet exemple : *Fichiers* doit
lire ce que le LMS permet, et rien de plus, **conformément au plan 0.20**.
Et la fenêtre de publication d'un espace commun, reprise de *Mes cours*,
offre encore les classes et le courrier aux élèves : source d'accident.

## Ce que dit 0.20, et ce que fait le code

0.20, § 8 : les dossiers personnels et les **espaces communs restent privés
aux professeurs** — on y prépare les DS, que la direction elle-même ne lit
pas avant l'heure. Une publication s'ouvre en lecture **aux groupes visés et
à `direction@`**, ensemble, au moment où elle devient visible.

La règle de lecture du LMS (`lib/lms/acces.ts`) le tient : la direction ne
lit que ce qui est **publié aux élèves** (visible, adressé à une classe ou à
une cohorte, hors espace). Le partage posé dans Stalwart
(`partageDe`, `lib/lms/publications.ts`) ne le tient pas : il ajoute
`direction@` à **toute** publication visible — d'espace commun, ou adressée
à des personnes seules.

Et le serveur laisse une publication d'espace viser les classes de son
niveau ; la règle de lecture la donne alors aux élèves, mais pas à la
direction. Deux couches, deux réponses.

## Tranché (Sadik, 22 oct.)

1. **Fichiers lit ce que le LMS permet** : le partage d'une publication est
   la traduction de la règle de lecture, jamais plus large.
2. **Un espace commun est entre professeurs** : ni classes, ni courrier aux
   élèves. La fenêtre de publication ne les offre plus ; le serveur les
   refuse.

## Ce qui en découle

- `direction@` lit une publication **seulement** quand elle est publiée aux
  élèves : visible, hors espace, adressée à une classe ou à une cohorte.
- Une publication d'espace se partage à son auteur, au groupe de l'espace,
  aux personnes nommées (lecture ou écriture) : rien d'autre.
- Les pièces portent le titulaire et l'écriture ; les lecteurs ne vivent
  que sur le dossier (0.20.1, 27 sept.). Une pièce qui en porterait d'autres
  est un écart.

## Les lots

| lot | | |
| --- | --- | --- |
| 1 | la règle | `partageDe` : `direction@` aux seules publications adressées aux élèves, aucun groupe pour un espace ; test |
| 2 | le relevé | lire tout le compte `lms` : le partage de chaque publication et de ses pièces, comparé à la règle ; les autres dossiers partagés, nommés. Lecture seule |
| 3 | la fenêtre d'un espace | sans classes ni « Prévenir » ; le serveur refuse classes, cohortes et courrier pour un espace ; au téléphone |
| 4 | la reprise | après la bascule : reposer le partage de chaque publication, retirer des pièces les lecteurs qu'elles ne doivent pas porter ; relevé recompté |
| 5 | le champ des droits | un filtre cumulable : une étiquette par personne, son accès à côté ; la complétion continue après chaque nom retenu ; au téléphone |

## Ce qu'on ne fait pas

- Toucher aux racines partagées à toute l'école (*Programmes*, entrées des
  groupes) : elles ne portent pas de publication, et le relevé les nomme.
- Ouvrir *Fichiers* à un collègue qui enseigne la même matière dans la même
  classe : le LMS le lui permet, *Fichiers* non. Plus étroit n'est pas un
  écart de confidentialité.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« basculer, puis le voir au téléphone ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
