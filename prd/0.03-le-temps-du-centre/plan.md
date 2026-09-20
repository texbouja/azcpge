# 0.03 — le temps du centre : plan

0.02 et ses suites ont donné au centre son annuaire : qui est là, ce qu'il est,
ce qu'il enseigne. Il lui manque **quand**. Ce chantier reprend de cpgesis les
trois fonctions qui restent — l'emploi du temps, l'agenda de l'année, l'appel —
et rien de plus.

## 1. Pourquoi la logique ne se recopie pas

cpgesis vivait **à côté** de Bulwark. Pour parler aux calendriers, il devait
fabriquer son propre client ; pour savoir qui demandait, il tenait ses propres
comptes et ses propres rôles. Ces deux moitiés-là n'ont plus lieu d'être :

- **le SIS *est* dans le socle**, et le socle est déjà un client des
  calendriers. Écrire un événement, c'est le même geste que le module
  Calendrier, par la même porte ;
- **les comptes et les rôles sont posés** (0.02 et ses suites). Rien à
  reprendre de ce côté — et c'est la moitié du code de cpgesis qui tombe.

Reste le métier : ce qui se répète, ce qui dure, et ce qu'on constate. C'est
lui qu'on reprend — **les règles, pas le code**.

## 2. L'inventaire, contrôlé

Le travail du modèle précédent existe sous forme exécutable — le script de
reprise du non-temporel, déjà passé. Il annonçait que le temporel « reste au
dump ». **Vérification faite sur le dump lui-même**, et elle corrige une idée
fausse : le schéma de cpgesis déclare bien plus de fonctions qu'il n'en a
jamais porté.

| Ce qui a des données | | Ce qui est vide |
| --- | --- | --- |
| séances | 3 567 | appréciations, conseils, décisions |
| règles de séance | 133 | devoirs, notes, grilles, coefficients |
| périodes | 3 | colles et leurs élèves, présences de colle |
| périodes × classes | 27 | notifications et leurs préférences |
| présences | 58 | remises, périodes × matières |

**Seize tables sur vingt-huit n'ont jamais servi.** Le périmètre ne se déduit
donc pas du schéma ancien : il se déduit de ce que le centre a réellement
fait — et ce que le centre a fait, ce sont exactement les trois fonctions que
Sadik nomme.

## 3. Ce qu'on fait

**L'emploi du temps.** Ce qui se répète : une classe, une matière, un
créneau, une récurrence hebdomadaire, et les dates qu'on en retire — vacances,
jours fériés. Cent trente-trois règles engendrent l'année. Les heures sont
**murales** : l'horloge du couloir, jamais un instant. Une règle qui porterait
un fuseau décalerait tout le trimestre au retour du Maroc au GMT.

**L'agenda de l'année.** Ce qui a une durée mais pas de récurrence : un
trimestre, des vacances, un concours blanc sur trois jours, un conseil. Deux
états, et la différence se voit — *planifiée*, elle n'existe que dans cet
écran ; *intégrée*, ses séances sont dans les emplois du temps, dans les
feuilles d'appel et dans les calendriers des téléphones.

**L'appel.** Pour une séance, qui était là. Une présence se constate, puis se
justifie — deux gestes, deux moments, deux personnes possibles.

**Et la synchronisation vers les calendriers**, qui est le geste par lequel le
temps du centre arrive sur les téléphones. Jamais en enregistrant un
formulaire : publier fait sonner deux cents téléphones, et cela se décide.

## 4. Ce qu'on ne fait pas, et pourquoi

- **Les devoirs, les notes, les grilles, les appréciations, le conseil de
  classe.** Déclarés chez cpgesis, jamais remplis. Les reprendre serait
  reprendre une intention, pas un usage — et une fonction qu'on porte sans
  savoir comment elle sert se porte mal.

  > **Corrigé par Sadik, 20 sept. — et c'est le raisonnement qui était
  > faux, pas seulement la liste.** Hors de ce chantier ne veut pas dire
  > abandonné : **les devoirs et le conseil de classe font le chantier
  > 0.04**. Les deux volets sont intriqués, et s'ils n'ont pas de données
  > chez cpgesis, celle-ci en porte la **logique métier** — qui est
  > précisément ce qu'un portage a à reprendre. Une table vide mesure ce
  > que le centre a eu le temps de saisir ; elle ne mesure pas la valeur du
  > code qui l'entoure.
  >
  > Restent hors périmètre à ce jour, sans échéance : les notes, les grilles
  > et les appréciations.
- **Les colles.** Le colloscope est un chantier à lui seul (FOUNDATIONS), et
  la colle n'est pas une séance — c'est une exception du métier, pas un cas
  particulier du même objet.
- **Les notifications.** Vides elles aussi. Le socle a déjà les siennes.
- **Un compte diffuseur.** Il avait sa raison d'être quand le SIS était
  dehors ; il n'en a plus. Chacun publie en son nom (FOUNDATIONS, décision 8).

## 5. Ce que le terrain a appris avant d'écrire ce plan

**Une séance ne porte pas sa matière.** Elle porte une classe, un groupe, un
professeur, un créneau. La matière est sur la **règle** qui l'engendre. C'est
ce qui permettra à un emploi du temps de citer la matière sans la répéter
trois mille fois.

**Le professeur ne se déduit pas toujours de la classe et de la matière.** La
simplification était tentante — les affectations disent déjà qui enseigne
quoi, où. Elle tient **soixante-sept fois sur soixante-huit** : *MPSI1 en
Physique* a deux professeurs, Aicha TIGHIOUART et Mohamed HIBATOUALLAH. Une
règle qui marche soixante-sept fois sur soixante-huit est le pire des cas —
elle s'installe, et elle trahit une fois. § 7.

**Les heures murales sont déjà là.** Les séances de cpgesis se stockent sans
fuseau, et les règles aussi. La reprise n'a donc rien à convertir — ce qui est
une bonne nouvelle, et la seule façon que ce le reste est de ne pas y toucher.

## 6. Les lots

**Lot 1 — le temps en base.** Règles, séances, périodes, présences : les
tables, leurs vocabulaires fermés, et l'épreuve de structure qui les tient.

**Lot 2 — la reprise.** Les 133 règles, les 3 567 séances, les 3 périodes et
leurs 27 classes, les 58 présences. À blanc d'abord, comme les autres reprises.

**Lot 3 — l'emploi du temps.** L'écran d'une classe et celui d'un professeur,
la saisie d'une règle, les dates retirées.

**Lot 4 — l'agenda.** Les périodes de l'année, leurs deux états, et
l'intégration qui descend leurs séances.

**Lot 5 — l'appel.** La feuille d'une séance, la constatation, la
justification.

**Lot 6 — la synchronisation.** Le temps du centre vers les calendriers
Stalwart, par un geste explicite, au nom de qui le fait. Le calendrier visé
est celui du **groupe de la classe**, là où ses élèves sont déjà ; les élèves
et les professeurs y consultent.

*Corrigé en cours de lot* — la première rédaction disait « ce qui est poussé
ne se révoque que par qui l'a poussé ». C'est faux du métier : l'emploi du
temps d'une classe appartient au centre, pas à celui qui a cliqué, et lier la
révocation à la personne figerait neuf calendriers au premier départ. Les
responsables du temps écrivent tous sur tous (`mayWriteAll`), et la trace dit
qui.

**Lot 7 — recette et clôture.**

## 7. Ce qui a été tranché — 19 sept.

**Le professeur d'une séance se déduit de sa classe et de sa matière.** La
règle du centre est qu'on n'y met jamais deux professeurs d'une même matière
dans une même classe (Sadik). L'emploi du temps n'aura donc rien à dire sur
qui enseigne : il cite la matière, et l'affectation répond.

L'unique exception n'en était pas une. TIGHIOUART gardait la physique de
MPSI1, reprise cette année par HIBATOUALLAH, pendant que **MPSI4 n'avait aucun
professeur de physique** — et ne portait que neuf règles d'emploi du temps
contre vingt et une pour ses sœurs. Les deux anomalies n'en faisaient qu'une :
une charge de l'an passé restée en place. Aicha TIGHIOUART a MPSI4, et les
sept classes scientifiques ont chacune un professeur de physique, un seul.

**La règle est désormais tenue par la base** et non par la vigilance : une
seconde affectation sur la même classe et la même matière est refusée. Une
règle qui porte une déduction et que la base ne tient pas se brise en
silence — et la déduction se met alors à désigner quelqu'un au hasard.

**Si un centre partage une matière** entre deux professeurs — l'un pour le
cours, l'autre pour les TD —, la réponse sera des **sous-matières**
(`maths-cours`, `maths-td`) plutôt qu'un assouplissement de la règle. La liste
des matières les accueille sans déploiement.
