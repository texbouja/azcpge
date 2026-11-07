# 0.20.7 — La direction peut accéder

Sadik, 2 nov. 2026 : « Certains [enseignants] refusent de laisser la
direction accéder à leurs publications, considérant que c'est leur
propriété intellectuelle. J'aimerais que tu ajoutes une checkbox dans
chaque modale qui permet de publier du contenu dans LMS avec le texte
“La direction peut accéder”, cochée par défaut. Bien sûr si décoché, la
direction ne voit pas la publication, seuls les élèves cibles la voient. »
Le Mur n'est pas concerné : y publier est un partage volontaire.

## 1. Ce qui est tranché (Sadik, 2 nov.)

| | |
| --- | --- |
| les modales | la seule modale de **Publications** (cours et activités) |
| sisadmin@ | fermé comme la direction — décision 8 : *il voit ce que voit la direction* ; pour corriger, *voir comme* un élève, avec son accord |
| le suivi de la direction (0.26) | la publication fermée **disparaît** |
| qui coche | l'**auteur** seul : c'est son œuvre |

## 2. Ce qu'une publication fermée ferme

La direction (`consulter_tout` : `superStaff`, `admin`) et l'administrateur
(`administrer`) atteignent une publication par quatre chemins ; chacun se
ferme :

1. **le LMS** — `peutLire`, `peutEcrire` (`lib/lms/acces.ts`), la
   suppression par l'administrateur ;
2. **Fichiers** — le dossier de la publication est partagé en lecture au
   groupe `direction` (`groupesEnLecture`) ; fermée, il ne l'est plus. Un
   dossier qui porte son partage n'hérite pas de son parent : rien d'autre
   ne l'ouvre ;
3. **le suivi de la direction** (`/api/lms/direction`) ;
4. **le fil et les annonces** — le fil de la publication, et l'annonce
   qu'elle émet au Flux.

Ce qu'elle ne ferme pas : qui l'atteint à un autre titre — un membre de la
direction qui enseigne la classe visée, un collègue nommé dans ses droits,
l'animateur d'une activité visée.

**La limite, dite à l'auteur s'il la demande** : les pièces vivent dans le
stockage de la plateforme ; l'exploitant de la machine y garde un accès
technique. La case ferme la plateforme, pas le disque.

## 3. La donnée

`lms_publications.direction_accede` — `boolean NOT NULL DEFAULT true`.
Absent du corps, il ne change pas. Migration **0169**, additive, avant la
bascule qui la lit.

## 4. Les lots

1. **La colonne, lue et écrite** — migration, schéma, création et
   correction ; l'auteur seul la change ; le partage suit.
2. **Les chemins fermés** — accès, fil, annonces, suivi de la direction.
3. **La case** — « La direction peut accéder », cochée par défaut.
4. **FOUNDATIONS** — la décision 8 amendée.
5. **L'épreuve** — au bureau et au téléphone.

## Clôture

**Clos le 7 nov. 2026, sans recette.** Ce qui restait (« migration 0169 ; lot 5 ») était une recette ; Sadik la lève : le code est en ligne depuis, et l'usage en tient lieu.
