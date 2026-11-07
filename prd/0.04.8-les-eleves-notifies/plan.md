# 0.04.8 — Les élèves notifiés de ce qui est publié pour eux

Sadik, 31 oct. 2026, après le rapport des consultations du jour :

> « Chaque nouvelle publication de contenu, dans LMS ou dans le Mur, doit
> notifier les élèves qui sont dans la liste de ses cibles. Les autres
> membres en dehors des élèves ne sont pas concernés par cette mesure. Un
> prof de français peut être agacé par des publications sur les maths ou la
> physique. »
>
> « Inclus toutes tes recommandations dans le chantier. »

## 1. Ce que le rapport du 31 oct. a montré

Deux publications du LMS en MP2 et quatre sujets de concours : **aucune
notification n'est partie**. « Prévenir » n'était pas coché (ni courrier, ni
annonce au Flux), et le système de 0.04.7 ne portait pas encore les gestes du
LMS. Les élèves qui ont lu (5 sur 29 en quatre heures et demie, puis 1 sur
29) sont arrivés d'eux-mêmes, par la page du cours. L'audimat ne savait pas
distinguer une arrivée par un avis d'une navigation ordinaire.

## 2. Ce qu'on fait

**Notifier les élèves, et eux seuls** — un élève : une fiche au statut
`eleve`. La notification est celle de 0.04.7 : gardée (la cloche), poussée
aux appareils. Elle part **une fois** par publication, « Prévenir » coché ou
non : le courrier reste le choix de l'auteur.

| ce qui paraît | qui est notifié | le lien |
| --- | --- | --- |
| une publication du LMS (aussitôt, ou à son heure par le minuteur) | les élèves des classes visées, chacun vers le cours de sa classe ; les élèves membres des activités visées — pas leurs animateurs | la publication |
| une annonce du Mur | les élèves de son public (classes, nommés) — pas les professeurs nommés | l'annonce |
| un article, un tutoriel (publié d'emblée, ou un brouillon qui paraît) | les élèves de son public : ses filières et années du cycle, tous si rien n'est coché | l'article |
| un sujet de concours publié | les élèves MP — la filière du sujet est celle du concours (PSI, PC…) ; un sujet ECS, les élèves ECS (Sadik, 31 oct.) | les sujets de la matière |

L'auteur n'est jamais notifié de sa propre publication.

**Mesurer** (les recommandations du rapport) :

- le lien d'une notification **et** celui d'un courrier d'avis (publication
  du LMS, annonce du Mur) portent `depuis=avis` ;
- l'audimat garde ce seul marqueur de la requête — la page se compte la
  même — et l'écran *Audimat* montre **Par un avis** : les pages ouvertes
  depuis un avis, sur la période et les filtres choisis.

## 3. Ce qui reste hors de ce chantier

- Une pièce ajoutée plus tard à une publication déjà notifiée ne notifie
  pas de nouveau.
- Les sujets de concours posés directement par sisadmin@ (sans
  proposition) ne notifient pas.
- Les autres gestes de l'inventaire de 0.04.7 (lot 4 : *Mes tâches*,
  réclamations…) restent à porter sur les notifications.

## 4. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — **notifier les élèves** | LMS, annonces, articles et tutoriels, sujets de concours ; les destinataires vérifiés sur la base |
| 2 — **mesurer** | `depuis=avis` sur les notifications et les courriers ; *Par un avis* dans l'Audimat |
| 3 — **recette** | la prochaine publication réelle : la cloche d'un élève, et *Par un avis* le lendemain |

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« réessayer l'activation au téléphone ; recette ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
