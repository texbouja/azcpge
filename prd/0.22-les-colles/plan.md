# 0.22 — Les colles

Les colles quittent la suite ordinaire (`0.06`) pour le LMS, où elles vivent :
le colloscope, les planches, l'évaluation, le compte rendu. Leurs
évaluations restent en base et se lisent dans le SIS, comme une note.

## 1. Ce qu'est une colle

- **La colle** : une interrogation orale d'une heure, d'un **groupe de colle**
  par un **colleur**, à un **créneau fixe** (jour, heure, salle).
- **Le groupe de colle** : 2, 3 ou 4 élèves d'une même classe. Leur nombre
  est pair sauf exception (30 élèves → 10 groupes de 3). **Un groupe de TP
  réunit des groupes de colle.**
- **Le colleur** : un professeur du centre, de la classe ou d'une autre, ou
  un intervenant extérieur. Tous ont un compte `tutor`. Un extérieur n'a la
  charge d'aucune classe, donc aucun cours ni dossier dans le LMS.
- **La semaine** : chaque groupe passe deux colles, une scientifique (maths
  ou physique en MP) et une de langue (français, ou anglais / arabe). Il
  alterne d'une semaine à l'autre.
- **Le cycle** : les groupes tournent sur les créneaux. Un cycle dure autant
  de semaines qu'il y a de groupes, et à la fin d'un cycle chaque élève est
  passé autant de fois chez chaque colleur.

## 2. Le colloscope

**Le colloscope est une table, sans dates.** Une feuille par classe : une
ligne par créneau (matière, colleur, jour, horaire, salle), puis une colonne
par semaine du cycle, d'en-tête libre (`Sem 1`, `Sem 2`…), qui dit quel
groupe passe. Une feuille `Eleves` range chaque élève dans son groupe. C'est
la forme du colloscope du centre (`Colloscope.xlsx`), telle qu'elle est.

**Il s'importe par le chemin commun** du SIS (0.13) : le classeur, les
feuilles actives, une carte par ligne, la correction en place, puis
l'enregistrement. À l'import :

- **les élèves** se reconnaissent par leur **code d'inscription** ;
- **les colleurs** s'écrivent en toutes lettres (`M. TAIBI`) : l'import
  propose le compte `tutor` qui correspond, on confirme une fois, et
  l'association est retenue pour les imports suivants ;
- **les salles** restent du texte.

**Un ré-import remplace le colloscope** d'une classe. Les rattrapages et les
évaluations déjà faites restent, puisqu'ils appartiennent à des élèves et à
des dates, pas à une ligne du tableau.

## 3. Des semaines du colloscope aux dates

**Les colles ont leur fenêtre** : une date de début et une date de fin,
posées dans l'Agenda comme une période « colles », attachée aux classes
qu'elle concerne. Une classe de deuxième année peut s'arrêter plus tôt.

**Les semaines de colle** sont les semaines de cette fenêtre, **vacances de
l'Agenda retirées**. La première colonne va à la première semaine, la
deuxième à la suivante, et ainsi de suite. Après la dernière colonne, on
repart de la première. Des vacances ne remettent rien à zéro : les colles
reprennent là où elles s'étaient arrêtées.

**Les colles datées se calculent, elles ne se recopient pas.** Changer les
vacances ou la fenêtre les déplace toutes d'un coup. Seules s'écrivent **les
exceptions** : une colle décalée dans la journée, ajournée à un autre jour,
un rattrapage pour une partie d'un groupe.

## 4. Qui voit quoi

| qui | ce qu'il voit, ce qu'il fait |
| --- | --- |
| **le colleur** | ses colles de la semaine et leurs élèves ; il décale, ajourne, programme un rattrapage ; il dépose ses planches, évalue, envoie les comptes rendus |
| **l'élève** | ses colles à venir (qui, quand, où) ; ses comptes rendus |
| **la direction, le staff** | tout le colloscope ; ils importent et corrigent ; ils lisent les évaluations dans le SIS |

**Le colleur ne voit que les élèves qu'il interroge.** Aujourd'hui un
professeur voit un élève par ses classes. Un colleur extérieur n'en a
aucune, et un professeur qui colle dans une autre classe n'y enseigne pas.
Le colloscope devient un **troisième lien** entre une personne et des
élèves, à côté d'« enseigne » et d'« étudie » : **interroge**. Il porte sur
les élèves de ses groupes, pas sur toute la classe.

## 5. Le déroulé d'une colle

1. **La planche.** Le colleur dépose ses planches depuis Files ou
   l'ordinateur, en image pour commencer. Il note le programme de la
   semaine.
2. **Le document du jour.** Si le colleur le demande, le SIS compose un
   document à remettre aux élèves ce jour-là, avec le paquet Typst du centre
   (déjà en place pour les bulletins).
3. **L'évaluation.** Sur ordinateur ou téléphone, le colleur passe d'une
   fiche d'élève à la suivante. Il donne une note par rubrique, écrit ses
   observations, et marque l'élève absent le cas échéant. La **note est la
   somme des rubriques** : elle se calcule, elle ne se saisit pas.
4. **Le compte rendu.** La planche et l'évaluation sont composées en PDF,
   puis envoyées au nom du colleur sur l'adresse interne de l'élève.

## 6. Où cela se trouve

- **Dans le LMS**, une entrée *Colles* : le colloscope et l'import pour la
  direction et le staff ; *Mes colles* pour le colleur (la semaine, les
  planches, l'évaluation, l'envoi) ; *Mes colles* pour l'élève.
- **Dans le SIS**, les évaluations se lisent comme des notes, et la fiche de
  l'élève gagne l'historique de ses colles, place prévue depuis 0.11.

## 7. Ce qu'on ne fait pas ici

- les planches en PDF ou en Markdown éditable : l'image d'abord (draft) ;
- l'envoi aux familles : il suivra la remise des bulletins (0.04.1) ;
- la composition du colloscope par l'application : il s'écrit dans le
  tableur, comme aujourd'hui.

## 8. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — le colloscope en base | l'import d'un classeur réel, élèves et colleurs reconnus, les groupes de colle en base |
| 2 — les dates | la période « colles » dans l'Agenda ; les colles datées de chaque classe, vacances sautées |
| 3 — le lien « interroge » | le colleur voit ses élèves, et eux seuls |
| 4 — mes colles | la semaine du colleur et celle de l'élève ; décaler, ajourner, rattraper |
| 5 — planche et évaluation | les planches déposées ; le carrousel, les rubriques, l'absence |
| 6 — le compte rendu | le PDF composé, l'envoi au nom du colleur ; le document du jour |
| 7 — dans le SIS | les évaluations lues comme des notes ; l'historique sur la fiche |
| 8 — recette | un compte de chaque rôle, dont un colleur extérieur, sur téléphone et sur poste |

## 9. À trancher

1. **Les rubriques et le barème.** Qui les pose, et à quel niveau : par
   matière pour tout le centre, par colleur, ou par classe ? Sur 20 ?
2. **Décaler ou ajourner** : le colleur seul, pour ses créneaux, ou aussi la
   direction ?
3. **Le Calendrier** : les colles datées apparaissent-elles dans le
   calendrier personnel du colleur et de l'élève, comme l'emploi du temps ?
4. **Les professeurs de la classe** lisent-ils les évaluations de colle de
   leurs élèves quand ils ne sont pas leur colleur ?
5. **Groupe de TP et groupes de colle.** Si un groupe de TP coupe un groupe
   de colle, l'import le signale-t-il, ou les deux découpages restent-ils
   indépendants ?
