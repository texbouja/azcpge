# 0.03 — journal

**Contradiction (ouverture, 19 sept.) — le schéma de cpgesis promet plus qu'il
n'a porté.** L'inventaire du modèle précédent vit sous forme exécutable
(`scripts/reprendre-cpge.mjs`) et annonce que « le temporel reste au dump ».
Contrôle fait sur le dump lui-même (`/opt/cpge/.build/sauvegardes/`,
`COPY … FROM stdin`) : **16 tables sur 28 sont vides**. Ont des données :
`seances` 3567, `regles_seance` 133, `periodes` 3, `periodes_classes` 27,
`presences` 58, `jetons_calendrier` 1, plus le non-temporel déjà repris.
Vides : devoirs, notes, grilles, coefficients, appréciations, conseils,
décisions, colles, colle_eleves, presences_colle, notifications, préférences,
remises, periodes_matieres, parametres, sessions_revoquees.

Le périmètre se déduit donc de **l'usage**, pas du schéma — et l'usage
coïncide avec les trois fonctions que Sadik nomme.

**Constat — `seances` ne porte pas de matière.** Colonnes : `type`, `annee`,
`classe_id`, `groupe_id`, `tutor_id`, `debut`, `fin`, `salle`. La matière vit
sur `regles_seance`. Conséquence directe pour l'emploi du temps : il cite la
matière de la règle, il ne la répète pas 3 567 fois.

**Constat — les heures sont déjà murales.** `seances.debut/fin` sont des
`timestamp` sans fuseau, et `regles_seance` porte `debut_le date` +
`heure_debut/heure_fin text`. Rien à convertir à la reprise ; le risque est
d'y toucher, pas de les laisser.

**Contradiction — le professeur ne se déduit pas toujours.** L'idée de tirer
le tutor des affectations (classe × matière) tient **67 fois sur 68** :
`MPSI1` + `Physique` porte deux professeurs (TIGHIOUART Aicha,
HIBATOUALLAH Mohamed). Une règle qui marche 67/68 s'installe puis trahit une
fois, en silence. **Question posée à Sadik** (plan § 7) : les deux se
partagent-ils les groupes de TP ? Si oui, `affectations` gagne un groupe et le
trio classe + matière + groupe lève l'ambiguïté.

**Constat — « agenda » chez cpgesis n'est pas un calendrier.** Ce sont les
**périodes de l'année** : ce qui a une durée sans récurrence (trimestre,
vacances, concours blanc, conseil). Deux états — *planifiée* (n'existe que
dans l'écran) et *intégrée* (ses séances sont dans les grilles, les feuilles
d'appel et les téléphones). L'intégration est un bouton distinct de
l'enregistrement, « parce que publier fait sonner deux cents téléphones ».
C'est mot pour mot notre geste explicite (FOUNDATIONS, décision 8) : la
reprise ne change donc pas la logique, elle la retrouve.

**Réponse (19 sept.) — la règle tient, et la base la tient désormais.** Sadik
tranche : jamais deux professeurs d'une même matière dans une même classe ; le
partage, s'il arrive, se dira par des sous-matières (`maths-cours`,
`maths-td`).

L'exception relevée à l'ouverture était **un reliquat, pas un contre-exemple**.
Enquête : l'ancien emploi du temps donnait MPSI1 à TIGHIOUART ; Sadik confirme
qu'HIBATOUALLAH l'a reprise cette année. Et MPSI4 n'avait **aucun** professeur
de physique — ni aujourd'hui ni dans l'ancien système, où elle ne portait que
9 règles contre 21 pour ses sœurs. Les deux anomalies n'en faisaient qu'une.

**Chemin écarté — passer Aicha en chimie**, comme demandé d'abord. Refusé
avant d'être écrit : toutes les classes scientifiques ont leur professeur de
chimie (Khaoula sur MP*/MP1/MP2/MPSI1, Zakaria sur MPSI2/3/4), et MPSI1 est
celle de Khaoula. La modification aurait **déplacé le doublon** de la physique
vers la chimie au lieu de le résoudre. Le relever a fait apparaître la bonne
réponse — MPSI4.

**Décision — l'unicité entre en base** (`affectations_un_professeur` sur
classe × matière × année, migration 0009), éprouvée par le refus. Sans elle,
une règle qui porte une déduction se brise en silence et la déduction désigne
quelqu'un au hasard. L'unicité porte l'année : un professeur change, le passé
reste lisible.

**Contradiction (lot 2) — le pilote a décalé les 3 567 séances de deux
heures.** `postgres.js` reconnaît une chaîne `AAAA-MM-JJ HH:MM:SS`, en fait
une `Date` — donc un **instant**, lu dans le fuseau de la machine — et
l'envoie en UTC. La reprise, lancée depuis une machine en `Europe/Berlin`
(+02), a écrit `06:00` là où le centre dit `08:00`. Constaté à l'œil sur la
première séance, puis mesuré : **toutes**.

Un `::timestamp` explicite n'y change rien : la conversion a lieu **avant**
l'envoi. Ce qui marche est de **séparer la date de l'heure** — ni l'une ni
l'autre ne ressemble à un instant — et de laisser le serveur les rassembler :
`(${jour} || ' ' || ${heure})::timestamp`.

Réparé par effacement et reprise, non par un `+ interval '2 hours'` : le
décalage n'aurait pas été uniforme (l'heure d'été de Berlin finit le 25 oct.,
celle du Maroc le 20 sept.), et une correction arithmétique aurait laissé une
partie de l'année juste et l'autre fausse. **Vérifié exhaustivement** : 3 567
séances, 0 divergence, juin 2027 compris.

C'est la règle d'AGENTS prise au pied de la lettre — *aucun code n'emprunte de
fuseau* — et elle vaut aussi pour les fuseaux qu'une bibliothèque emprunte à
votre place. Les instants, eux (`constatee_le`), portent leur décalage au dump
(`+00`) et leur conversion est légitime : ce sont des instants, pas des heures
de couloir.

**Décisions (lots 3 à 5, 19 sept.) — l'appel.** Sadik tranche deux points qui
changent le modèle, pas seulement l'écran :

1. **On ne se prononce pas sur chaque élève** — présent est l'état courant,
   seul l'absent se note.
2. **Un bouton de validation, et rien avant lui** — sans quoi chaque
   hésitation du professeur (cocher puis décocher) laisserait sa trace.

D'où `seances.appel_le` / `appel_par` : « personne n'est noté absent » et
« l'appel n'a pas été fait » se ressembleraient sans cette marque, et le
second cache une absence. La validation réécrit la feuille en entier — ce qui
n'y figure plus redevient présent — et ne retient que des absents inscrits
dans la classe de la séance : une liste venue de l'écran ne fait pas foi sur
qui appartient où.

Les 58 présences `present` reprises de cpgesis ne sont pas converties : elles
sont l'histoire, et leur séance a reçu sa marque d'appel depuis leur date de
constatation.

**Constat — la déduction du professeur a montré sa vertu.** MPSI1 en physique
affiche Mohamed HIBATOUALLAH sur les 669 séances de l'année sans qu'aucune
n'ait été retouchée : corriger une affectation a suffi. Avec un `tutor_id`
recopié sur chaque séance, il aurait fallu 669 écritures — ou un oubli.

**Constat — l'écran ne fabrique jamais d'instant.** Les heures murales se
découpent (`slice`), elles ne se parsent pas : un seul `new Date(debut)` dans
l'emploi du temps rendrait l'année dans le fuseau du navigateur. Même piège
que celui du pilote au lot 2, à l'autre bout de la chaîne.
