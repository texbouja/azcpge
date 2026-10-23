# 0.90 — Le TIPE

Le TIPE était prévu dès le départ (la carte de l'élève lui gardait une
place, 0.11 § 2) et n'avait jamais été construit. Il prend sa dizaine :
c'est un domaine à lui, qui aura ses suites — les rubriques de la grille
d'avancement (0.90.1), puis le suivi dans *Mes tâches* (0.29).

## 1. Ce qu'est le TIPE, ici

**Une séance de la classe.** Deux heures par semaine, fixées pour la
classe entière, comme un cours, et **pour toute l'année des cours**. Elle
n'a pas de matière : **tous les encadrants de la classe y sont
présents**. Elle paraît à l'emploi du temps de la classe et dans l'agenda
de chacun de ses encadrants.

**Des échéances, dans l'Agenda du centre.** L'élève avance par étapes,
chacune bornée par une échéance qu'il doit tenir. Une échéance est une
période de l'Agenda d'une nature à elle, *TIPE* : un nom, une ouverture,
une clôture, à leurs heures, et les classes qu'elle vise — c'est ainsi
qu'elle dépend du niveau. Elle est de deux sortes :

- **du concours** — les étapes du portail SCEI, strictes, qui ne visent
  que la deuxième année. Pour la session 2026 :

  | étape | ouverture | clôture | ce que l'élève y fait |
  | --- | --- | --- | --- |
  | Étape 1 | 15 janv., 9 h | 5 févr., 14 h | déclare son encadrant ; titre et motivation ; MCOT ; travail en groupe |
  | Étape 2 | 25 févr., 9 h | 9 juin, 14 h | compléments bibliographiques ; présentation orale téléversée ; DOT |
  | Étape 3 | 11 juin, 9 h | 19 juin, 14 h | l'encadrant valide les livrables |

  Le centre les saisit chaque année quand SCEI les publie ;
- **du centre** — celles qu'il ajoute pour que l'élève soit prêt à
  chaque étape, en première comme en deuxième année.

Les rubriques de chaque étape ne sont pas encore connues : une échéance
du centre porte pour l'instant un nom générique (*Étape 1*, *Étape 2*…),
qu'on renomme dans l'Agenda.

**Deux matières : Maths et Physique.** Elles seules donnent un encadrant.
L'élève peut solliciter les professeurs des autres matières ; cela ne
passe pas par la plateforme.

**L'encadrement.** Un encadrant **encadre, dans une matière, des élèves
choisis un à un**, dans une ou plusieurs classes. C'est cela qui donne à
l'élève **sa matière** et **son encadrant** : la matière de l'élève est
celle de l'encadrant qui l'a coché.

- **Les encadrants par défaut** d'une classe sont ses professeurs de Maths
  et de Physique. Ils paraissent d'office, sans qu'on les recopie : un
  changement de professeur vaut aussitôt.
- La direction **ajoute** d'autres encadrants, de la classe ou non.
- Un élève a **un encadrant, un seul** ; le cocher ailleurs le déplace.
- **Les encadrants d'une classe**, ceux qui sont à sa séance, sont ses
  encadrants par défaut et ceux qui y encadrent au moins un élève.

**Le sujet de l'élève.** Son **titre**, qu'il écrit lui-même. Pour
changer de matière, il **le demande** depuis sa carte ; la direction
accepte en le déplaçant dans *Encadrement*, ou refuse.

**Les pièces.** L'élève attache à sa carte ses fichiers : références,
documents personnels, la présentation de son sujet quand elle existe.
Elles sont lues par **son encadrant** et par **la direction**, et par
personne d'autre. Quand l'encadrant change, la lecture passe de l'ancien
au nouveau. L'élève seul en dépose ; un encadrant qui veut lui faire
passer un document le lui envoie par courrier.

**L'appel.** À la séance TIPE, **chaque encadrant fait l'appel de ses
élèves** : la séance a une feuille par encadrant, et une feuille *Sans
encadrant*, que tout encadrant présent peut tenir, pour les élèves qu'on
n'a pas encore cochés.

## 2. Les écrans

### Dans l'Agenda — les échéances

L'Agenda gagne la nature *TIPE*. Une échéance s'y pose comme un DS :
nom, ouverture, clôture, classes, et **Concours** ou **Centre**. Elle se
publie dans le calendrier des classes visées ; l'élève la retrouve dans
son agenda et sur son téléphone.

### La section *TIPE*, dans le SIS — deux écrans

**Encadrement — direction.** Un réglage, qui dit la vérité de
l'encadrement : **une carte par encadrant**, et dans chacune la liste des
élèves qu'il encadre, par classe.

- Les cartes des **encadrants par défaut** sont là d'office.
- **Ajouter** (en tête) : un professeur et sa matière, une carte de plus.
- **Ajouter** (dans une carte) : choisir des classes ; pour chacune, la
  liste de ses élèves, à cocher. Un élève déjà encadré ailleurs porte le
  nom de son encadrant ; le cocher le déplace.
- Une demande de changement de matière se signale sur la carte de
  l'encadrant actuel.

**Suivi des élèves — direction, encadrant, élève.** Les cartes des
élèves ; elles ne disent rien qu'*Encadrement* et l'Agenda ne disent.

| qui | ce qu'il y trouve |
| --- | --- |
| la direction | toutes, filtrées par classe ; elle tranche les demandes |
| l'encadrant | les siennes, toutes classes réunies, rangées par classe |
| l'élève | la sienne : il écrit son titre, dépose et retire ses pièces, demande un changement de matière |
| la scolarité, l'admin | ce que voit la direction, en lecture pour la scolarité |

**La carte** : nom de l'élève, titre, matière, encadrant, **les échéances
de sa classe** (la prochaine en évidence, celles du concours marquées),
une demande en attente, le nombre de pièces. Ouverte, elle montre les
pièces. L'état de l'élève à chaque échéance viendra avec les rubriques
(0.90.1) : l'encadrant seul le tiendra.

Ces écrans suivent la règle de la maison : des intitulés et des boutons,
aucune phrase qui explique. Ils se vérifient sur un téléphone avant
d'être livrés.

## 3. Les droits

| | titre | encadrement (matière, encadrant) | échéances | demande de changement | pièces | état aux échéances (0.90.1) |
| --- | --- | --- | --- | --- | --- | --- |
| direction | lit | écrit | écrit, dans l'Agenda | tranche | lit | lit |
| encadrant | lit | lit | lit | lit | lit | écrit |
| élève | écrit | lit | lit | dépose | ajoute, retire | lit |
| autre professeur de la classe | lit, sur la fiche | lit, sur la fiche | lit | — | — | — |

Le lien « encadre » est un nouveau **« sur qui »**, à côté de la classe et
de la cohorte : un encadrant ouvre la fiche des élèves qu'il encadre, même
hors de ses classes. Il se lit dans l'encadrement, il ne se recopie nulle
part.

## 4. Où vivent les pièces

Dans le **Drive du centre** (0.21), au dossier de l'élève :
`eleves/<prenom_nom>/TIPE/<année>/`. Le quota de l'élève s'applique
(0.10.4) : sa part du Drive du centre compte ce dossier, comme celle d'un
professeur compte le sien. Attacher se fait depuis l'ordinateur ou depuis
Files, comme une pièce de publication.

**Qui y a quel droit** — mesuré sur la version posée (lot 1, 23 oct.) :

| qui | droit sur le dossier | pourquoi |
| --- | --- | --- |
| l'élève | écrire (déposer, retirer, ranger), **sans partager** | ses pièces ne vont qu'où le centre les envoie |
| son encadrant | lire | |
| la direction (`direction@`) | lire | |
| `sisadmin@` | tout | il pose le dossier et en tient le partage |

- **Le centre tient le partage, pas une personne.** `sisadmin@` pose le
  dossier, comme il pose les portes d'entrée, et y reste : c'est lui qui
  le repartage, de jour comme de nuit. Le geste, lui, est celui du membre
  de la direction qui déplace l'élève : le journal des actions (0.18) le
  garde à son nom.
- **Le partage se recopie sur chaque pièce à sa création.** Changer celui
  du dossier ne touche pas ce qu'il contient déjà. **Déplacer un élève,
  c'est donc réécrire le partage du dossier et de tout ce qu'il
  contient** : l'ancien encadrant perd la lecture aussitôt, le nouveau la
  reçoit aussitôt (mesuré).
- Ce qui change sans geste dans *Encadrement* — le départ d'un encadrant —
  se rattrape par la tâche de nuit, au nom de `sisadmin@` (FOUNDATIONS :
  les machines agissent au nom d'un compte du centre).
- **L'élève est maître de ses pièces**, jusqu'à détruire son dossier. Rien
  ne l'en empêche. Un dossier détruit se repose vide, avec ses partages,
  par la même tâche de nuit, ou au prochain dépôt. Une pièce perdue, par
  accident ou non, se retrouve dans la sauvegarde de la nuit (0.10.3), à
  la demande.
- **La carte montre les pièces que le socle a attachées**, lues en base,
  et non tout ce que contient le dossier : quiconque atteint le compte
  `lms` peut y écrire à l'aveugle (0.21, M.4b). Une pièce que l'élève a
  retirée depuis Files disparaît de la carte à la lecture suivante.

## 5. Ce que le TIPE touche ailleurs

| où | ce qui change |
| --- | --- |
| **la navigation du SIS** | une section *TIPE* : *Encadrement*, *Suivi des élèves* |
| **l'emploi du temps** | une nature de séance de plus, *TIPE*, posée par une règle, sans matière |
| **l'Agenda** | une nature de période de plus, *TIPE*, qui ne descend pas en séances ; *Concours* ou *Centre* |
| **le calendrier** | la séance descend dans celui de la classe et de chaque encadrant de la classe ; les échéances, dans celui des classes visées |
| **l'appel** | une séance a aujourd'hui un seul professeur, celui de sa matière ; la séance TIPE a une feuille par encadrant et une *Sans encadrant*, et le rappel d'appel (0.29) suit chacune |
| **la fiche de l'élève** (0.11) et *Ma fiche* | une section TIPE : titre, matière, encadrant, prochaine échéance |
| **les droits** | le lien « encadre » (§ 3) |
| **Files** | le dossier TIPE de l'élève et ses partages (§ 4) |
| **le quota** (0.10.4) | la part de l'élève dans le Drive du centre |
| **les notifications** (0.04.2) | une demande de changement de matière, et sa réponse |
| **le journal des actions** (0.18) | encadrer, déplacer, trancher une demande |
| **les données personnelles** (0.17) | le sujet et les pièces entrent dans ce que l'élève reçoit de lui |
| **la démonstration** (0.16.1) | des échéances des deux sortes, un encadrant ajouté, une demande, des pièces |
| **un départ** | un encadrant qui part : ses élèves reviennent à l'encadrant par défaut de leur classe dans la matière ; un élève qui part : son sujet reste, fermé |

## 6. Ce qu'on ne fait pas

- **Les rubriques des étapes**, et l'état que l'encadrant y tient :
  0.90.1, sur la carte de l'élève.
- **Le portail SCEI** : l'élève y saisit son MCOT et son DOT, l'encadrant
  y valide ; la plateforme n'y touche pas et n'en recopie rien.
- **Le TIPE dans *Mes tâches*** (0.29) : plus tard.
- **Les pièces de l'encadrant** : il passe par le courrier.
- **Les professeurs sollicités** hors Maths et Physique : rien à l'écran.
- **Aucune cohorte TIPE** : l'encadrement coche des élèves un à un, d'une
  personne à une personne (journal, chemin écarté). Les élèves d'un
  encadrant dans une classe forment son groupe d'appel, lu dans
  l'encadrement.
- **Le travail en groupe** : chaque élève a sa carte, son titre et son
  dossier, même quand des élèves travaillent ensemble et que leurs
  pièces se répètent.
- **Rien dans l'annuaire Stalwart** : ni groupe, ni adresse.
- **L'import d'élèves** ne porte pas de colonne TIPE.

## 7. Les lots

| lot | |
| --- | --- |
| 1 | **mesure** : le dossier de l'élève dans le Drive du centre, ses droits, la reprise du partage (§ 4). Rien n'est commité qu'au journal |
| 2 | **la base** : encadrants ajoutés, encadrement, sujets, demandes, pièces ; la nature de séance et la nature de période `tipe`, la sorte d'une échéance. Migration additive |
| 3 | **les échéances dans l'Agenda** : la nature, *Concours* ou *Centre*, la publication dans le calendrier des classes |
| 4 | ***Encadrement*** : les cartes d'encadrant, l'ajout, les classes, les élèves à cocher |
| 5 | **la séance** : la règle, l'emploi du temps, l'agenda des encadrants, les feuilles d'appel, le rappel d'appel |
| 6 | **le lien « encadre »** et ***Suivi des élèves*** pour la direction et l'encadrant |
| 7 | **la carte de l'élève** : titre, échéances, demande de changement, pièces (dossier, dépôt, retrait, partages, quota, rattrapage de nuit) |
| 8 | **la fiche** (0.11) et *Ma fiche* |
| 9 | **les à-côtés** : notifications, journal des actions, données personnelles, démonstration |
| 10 | **recette** par *Voir comme* (direction, encadrant, élève de démonstration), sur téléphone ; bascule |

## 8. À trancher

Rien.

## 9. Tranché (Sadik, 23 oct.)

1. **Les matières** : Maths et Physique seules donnent un encadrant.
   L'élève peut solliciter les professeurs des autres matières.
2. **Plusieurs encadrants d'une matière** dans une classe : oui, réglés
   par la direction ; par défaut, le professeur de la matière.
3. **Le titre** s'écrit par l'élève. **La matière et l'encadrant**, par la
   direction : l'élève qui veut changer de matière le lui demande.
4. **L'appel** : chaque encadrant fait l'appel de ses élèves ; une
   feuille *Sans encadrant* pour ceux qu'on n'a pas encore cochés
   (recommandation, sans objection).
5. **Les pièces** : l'élève seul. L'encadrant envoie un document par
   courrier, pour garder les droits simples.
6. **Le professeur de la classe qui n'encadre pas** voit titre, matière et
   encadrant sur la fiche, sans les pièces.
7. **Une section TIPE** : *Encadrement* (une carte par encadrant, ses
   élèves cochés par classe, ce qui fixe aussi leur matière) et *Suivi
   des élèves*.
8. **Le TIPE suit l'année des cours** : ni début ni fin à lui.
9. **Les échéances vivent dans l'Agenda du centre.** Elles dépendent du
   niveau : celles du concours (portail SCEI) ne visent que la deuxième
   année, et le centre ajoute les siennes. Noms génériques en attendant
   les rubriques.

*Le 23 oct., à la suite :*

10. **Pas de travail en groupe** dans la plateforme : chaque élève a son
    dossier propre, quitte à ce que des pièces se répètent.
11. **L'élève est maître de ses documents** : il peut détruire ses pièces
    et son dossier. La sauvegarde de la nuit suffit à retrouver ce qui
    s'est perdu.

## 10. État (23 oct., soir)

**En ligne.** Lots 1 à 9 livrés et basculés ; migrations 0139 (base) et
0140 (droits des écrans) appliquées. Recette sous la direction et par
*Voir comme* le professeur et l'élève de démonstration, au bureau et au
téléphone : *Suivi des élèves*, la fiche, *Ma semaine*, les routes.

Ce qui reste :

- *Encadrement* n'a été vu que vide : aucune classe réelle n'a encore sa
  séance TIPE, et la démonstration en est exclue. À voir à la première
  séance posée.
- Le dépôt d'une pièce n'a pas été éprouvé à l'écran : l'élève de
  démonstration n'a pas de porte vers le Drive du centre.
- La politique de confidentialité en ligne (`/var/www`) attend la copie
  de `site/confidentialite.html` (`root`).
- La démonstration est posée (elle ne l'était plus) ; elle s'efface par
  `scripts/demo-poser.ts --effacer`.
