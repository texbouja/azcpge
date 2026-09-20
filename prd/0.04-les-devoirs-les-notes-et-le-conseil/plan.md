# 0.04 — Les devoirs, les notes, les grilles et le conseil de classe

Le centre sait qui il accueille, et il sait quand. Ce chantier lui donne ce
qu'il en fait : un devoir a lieu, des copies reviennent, des moyennes se
lisent, et un conseil décide.

Quatre objets, une seule chaîne. On ne peut en porter un sans les autres : un
devoir sans notes est une coquille, une note sans grille n'a pas de poids, et
un conseil qui ne lit ni l'une ni l'autre ne décide de rien.

## 1. Ce que « livré » veut dire ici

**La logique vit dans l'interface autant que dans le code qui tourne
derrière.** Un écran qui affiche des chiffres justes mais ne refuse rien,
n'avertit de rien et ne distingue pas deux états que le métier distingue n'est
pas un écran livré : c'est une vitrine.

Ce chantier se juge donc sur quatre points, lot par lot :

1. **Tout geste que l'écran propose aboutit** — pas de bouton qui ne fasse
   rien, pas de colonne toujours vide.
2. **Tout refus se nomme**, à l'endroit où il se produit, avec ce qu'il faut
   pour le comprendre : *combien* de notes sont en jeu, *quelle* matière
   manque. Un refus muet ressemble à une panne, et on le contourne.
3. **Tout effet large s'annonce avant.** Certaines actions en déplacent
   d'autres à distance — ajouter une classe à un devoir change les notes
   d'élèves qui ne sont pas dans cette classe. Cela se dit, sinon cela se
   découvre.
4. **Les états que le métier distingue se voient.** *Pas encore corrigé* et
   *copie non rendue* ne sont pas la même chose ; un écran qui les affiche
   pareil a perdu l'information.

## 2. Les dix-sept règles du métier

**1. La saisie des notes revient à la scolarité.** Le professeur lit, il
n'écrit pas.

> **Il ne perd pas la vue, il perd la plume.**

**2. D'où la demande de rectification.** Le professeur voit une note qui lui
paraît fausse : il la signale, la scolarité tranche. Deux personnes qui
corrigent la même note finissent par se contredire, et le conflit se règle
entre humains, pas entre versions.

**3. Rien de ce qui se calcule ne se stocke.** Ni la note ramenée sur 20, ni la
moyenne, ni le rang. La raison est dans le calcul : l'harmonisation d'une copie
dépend des extrêmes de l'épreuve, donc **corriger une copie déplace toute la
classe**. Un nombre écrit en base resterait celui d'avant, et personne ne
saurait dire lequel des deux est vrai. Seule la note brute se stocke — c'est la
seule chose que le correcteur ait écrite.

**4. L'harmonisation porte sur l'épreuve entière, jamais sur la classe qu'on
regarde.** L'épreuve, c'est **le devoir et toutes les classes qu'il vise** : la
collecte des notes et l'harmonisation se font sur la liste complète de leurs
élèves. Harmoniser classe par classe paraît naturel et donnerait autant
d'échelles que de classes, sous lesquelles un rang ne veut plus rien dire.

**5. Une absence n'est pas un zéro.** Elle sort du numérateur et du
dénominateur, elle n'a pas de rang, et elle n'entre pas dans les extrêmes qui
fixent l'échelle. Une copie jamais rendue tirerait l'harmonisation vers le bas
et donnerait à toute la classe une note que personne n'a méritée. Ce qui manque
relève de l'assiduité, qui a sa propre colonne au bulletin.

**6. Un devoir naît dans l'agenda, et nulle part ailleurs.** C'est déjà
l'agenda qui programme le temps du centre et qui sait cocher des classes
cibles : poser un événement de nature *devoir* y fait naître, du même geste,
son entrée dans l'écran Devoirs. Les classes ne sont donc écrites qu'une fois,
et rien ne peut diverger.

**7. Ce sont ces classes, et elles seules, qui rendent un devoir commun.** Rien
dans le code ne distingue un DS commun d'un DS de classe : quatre classes
cochées font l'un, une seule fait l'autre, et c'est le même objet. Le DS commun
n'est pas pratiqué dans tous les centres — une application qui le porterait en
dur serait à défaire dans le premier qui ne le pratique pas.

**8. Le trimestre ne se saisit pas, il se déduit** de la date du devoir. Le
demander au formulaire ouvrirait la porte à un DS du 10 décembre rangé dans le
premier trimestre par distraction.

**9. Les lignes naissent par intention, et rien ne s'écrit avant.** L'entrée du
devoir existe dès l'agenda ; **les notes n'existent pas encore**. Au moment
voulu, la scolarité déroule la liste des élèves des classes visées et saisit.

Créer deux cents lignes vides à la programmation d'un DS remplirait la base
d'entrées mortes — et une correction dans l'agenda, un DS déplacé ou une classe
décochée, les laisserait orphelines sans que personne les voie.

**Une ligne de note naît donc à la première saisie**, y compris quand cette
saisie est « absent ». C'est ce qui distingue *pas encore corrigé* de *copie
non rendue*.

**10. Ce qui est noté ne se déprogramme plus.** Tant qu'aucune note n'existe,
le devoir suit l'agenda sans réserve. Dès la première, la règle s'inverse.

| Dans l'agenda | Devoir sans note | Devoir avec notes |
| --- | --- | --- |
| le DS est **déplacé** | il suit | il suit — sauf s'il quitte un trimestre déjà clos |
| une classe est **ajoutée** | elle entre | elle entre, **et les notes sur 20 de tout le monde bougent** |
| une classe est **retirée** | elle sort | **refus**, en disant combien de notes elle porte |
| l'événement **change de nature** | l'entrée disparaît | **refus** |
| l'événement est **supprimé** | l'entrée disparaît | **refus** |

On refuse plutôt qu'on ne détache : un devoir sans événement n'a plus de date,
donc plus de trimestre, donc plus de bulletin où aller. Et le cas ne se
présente que par erreur — on ne déprogramme pas un DS dont les copies sont
corrigées, puisqu'il a eu lieu.

**11. Le bulletin donne ses matières une par une.** Six colonnes pour chacune :

| | |
| --- | --- |
| moyenne de l'élève | la sienne, dans cette matière |
| rang | sa place — *périmètre à la règle 13* |
| moyenne de la classe | le repère |
| moyenne minimale | l'étendue basse |
| moyenne maximale | l'étendue haute |
| appréciation | celle du professeur de la matière |

Puis, sur le document entier : les **absences** justifiées et non justifiées
distinguées, une **appréciation globale** écrite par le conseil, et au
troisième trimestre seulement, la **décision de passage**.

**Et une moyenne générale, si le centre en veut une.** Certains en portent une,
pour une raison qui n'est pas pédagogique : le bulletin est un **document
officiel**, et il leur sert d'appui juridique quand ils accordent des
privilèges aux élèves selon leur performance. Un avantage qui ne s'appuie sur
rien d'écrit se conteste. C'est donc un **réglage du centre**, absent par
défaut.

Elle se calcule avec **les coefficients que le conseil a adoptés** (règle 13).
Le bulletin ne nomme aucune grille et n'en montre aucun chiffre — mais ce sont
eux qui l'ont produite.

**12. Une grille appartient à une école *et* à une filière.** Ce n'est pas
« CCMP » mais `CCMP-MP`, `CCMP-MPI`, `CCMP-PC`, `CCMP-PSI` : sous le même nom,
les mêmes concours n'ont pas les mêmes épreuves selon la voie. Confondre les
deux fait entrer dans une grille une matière que la filière ne passe pas — et
la règle du refus bruyant, ci-dessous, sort alors du classement une classe
entière.

**Le coefficient d'une matière, c'est la somme des coefficients de ses
épreuves.** Un concours liste des épreuves, un centre a des matières : en MP
il y a toujours deux épreuves de mathématiques, et le coefficient de la
matière *Mathématiques* est leur somme.

**Les matières du centre ne se subdivisent pas** pour autant. On ne distingue
pas l'algèbre de l'analyse dans un DS : le thème suit la période — telle
période ne portera que de l'analyse, telle autre les deux — et cela se lit
dans l'intitulé, pas dans le modèle.

**Une grille n'est qu'une commodité.** C'est une référence qui facilite une
décision, pas une autorité : ce qui compte est ce que le conseil en retient
(règle 13). En changer refait le classement sous les yeux et n'écrit rien.

Quand des coefficients s'appliquent, les deux écarts ne se traitent pas
pareil :

- *une matière notée qu'ils n'adressent pas* — elle **n'entre pas dans le
  calcul**, ni au numérateur ni au dénominateur. Un concours ne coefficiente
  pas tout ce qu'un centre enseigne ;
- *une matière qu'ils exigent et que l'élève n'a pas notée* — **refus
  bruyant**. Il n'y a pas de moyenne à rendre : la calculer sans cette matière
  donnerait un chiffre comparable à rien, et compter zéro punirait sans borne.

Le second cas est celui qui coûte cher : une matière de trop **sort du
classement tous les élèves qui ne l'ont pas**, et déclasse une classe entière.
Il doit se voir, pas se lire dans une case vide.

**13. Le conseil naît dans l'agenda, et sa sélection de classes décide du
rang.** Un conseil se tient tantôt classe par classe, tantôt sur toutes les
classes d'une même filière ou d'un même niveau : cela dépend des traditions du
centre, et rien de cela n'a à vivre dans le code. L'agenda coche les classes,
et ce choix suffit.

**Le rang du bulletin se calcule sur les classes du conseil**, et non sur le
rang que portait le devoir. Un rang de DS dit une place dans une épreuve ; un
rang de bulletin dit une place dans le groupe que le conseil a défini. Ce ne
sont pas les mêmes nombres et ils ne se recopient pas l'un dans l'autre.

> **La sélection des classes dans un conseil est auto-suffisante** : le
> périmètre du rang, c'est elle.

**Et c'est encore elle qui dit quelles grilles s'offrent.** L'écran ne propose
que celles de la filière des classes visées : une classe de voie commerciale
ne se voit pas proposer les banques scientifiques, sans qu'aucun cas
particulier n'ait été écrit.

**Le conseil adopte des coefficients, il n'adopte pas une grille.** Il en
choisit une pour partir de quelque part, il l'ajuste s'il le juge bon — et ce
sont **les nombres retenus** qui restent attachés à lui, pas le nom d'où ils
viennent. Deux conséquences, et elles sont le cœur du dispositif :

- **la grille d'origine ne bouge pas.** L'ajustement vaut pour ce conseil-ci
  et ne touche pas le catalogue ;
- **le conseil ne change plus de chiffres dans le dos de personne.** Corriger
  une grille l'an prochain ne recompose pas un conseil tenu l'an dernier.

C'est ce qui rend une moyenne générale **stable et explicable**, condition de
son usage comme pièce officielle : elle dit ce que le conseil a décidé ce
jour-là.

**14. Le conseil est souverain, et ce qui est clos ne se réécrit plus.**
L'écran est un carrousel — un bulletin par écran, on avance élève par élève,
l'appréciation s'enregistre à la frappe.

**Il se prépare, et il reste vivant.** Ouvrir un conseil demande un calcul sur
toute la sélection. Deux exigences qui paraissent s'opposer et ne s'opposent
pas :

- **préparé à l'avance** — les bulletins se chargent d'un coup, pour
  qu'avancer et revenir soient instantanés devant une équipe ;
- **réactif** — corriger une note met à jour **tous** les bulletins concernés,
  parce qu'elle déplace des rangs.

Préparer un conseil, ce n'est donc pas figer ses chiffres : c'est réunir ce qui
lui manque et tout charger en une fois. Rien de ce qui se calcule ne se stocke
(règle 3), et c'est cela qui rend la réactivité gratuite.

**15. Le conseil se tient sur du vivant ; le bulletin est un document, et il
se produit par intention.** Ce sont deux moments, deux écrans, deux natures —
les confondre coûte l'un ou l'autre.

*Pendant le conseil*, on lit du **rendu HTML** : cela se recalcule à la
correction d'une note, et une équipe qui délibère a besoin que ce qu'elle voit
soit vrai à la seconde.

*Après*, la direction **produit les bulletins**. Ce geste est une validation
du processus : il dit que les données ne bougeront plus, et il fige ce qu'il
porte. C'est ce qui fait qu'un bulletin fait foi — un document dont les
chiffres changeraient après signature n'en serait pas un.

La règle 3 n'est pas contredite : rien de ce qui se **calcule** ne se stocke,
et les écrans restent vivants. Le bulletin produit n'est pas une vue, c'est
une **archive** — la trace de ce qui a été arrêté, ce jour-là, par qui.

**16. Le professeur garde la plume sur l'appréciation — et il y en a deux.**
C'est l'exact pendant de la règle 1 : il perd la plume sur les notes, il la
garde sur le commentaire. Les deux s'écrivent dans la même position — **un
champ modifiable posé à côté de chiffres qui ne le sont pas**.

*Celle du bulletin* se fait une fois par trimestre et par matière, sur la base
des notes, avant le conseil. C'est la sixième colonne.

*Celle du devoir* se fait DS par DS. Elle est moins formelle, et c'est sa
valeur : elle porte les conseils pédagogiques qu'un élève peut suivre pendant
qu'il s'en souvient encore.

**17. Au troisième trimestre, le conseil décide du passage, et la classe qui se
forme n'est pas toujours la sienne.** Une classe d'élite rassemble des élèves
venus de plusieurs classes : c'est le dernier conseil de chacune qui désigne
ses candidats, mais la classe qui en naît est transversale.

Une décision est donc prise par *un* conseil, pour *un* élève, vers *une*
classe de destination qui n'est pas celle du conseil — et l'effectif de la
classe d'arrivée s'agrège après, sans jamais bloquer un conseil qui attendrait
les autres.

## 3. Le bulletin, la donnée la plus sensible du centre

> **Ni les professeurs ni les élèves ne voient les bulletins.** Scolarité et
> direction, exclusivement.

Écran réservé, **journalisé à la consultation autant qu'à l'écriture**, et le
document jamais servi depuis une adresse devinable — un jeton à usage unique,
qui expire, lié à la session. Aucun envoi automatique tant que la remise n'est
pas tranchée.

**Produire les bulletins est un acte de la direction**, et un acte qui se
date : il arrête les chiffres. Ce qui se lit pendant le conseil n'est pas ce
document — c'est une vue, et elle bouge (règle 15).

## 4. Ce sur quoi le chantier s'appuie

Quatre choses sont déjà posées et ne sont pas à refaire :

- **les rôles et la portée** — qui voit quelles classes est répondu ; il reste
  à dire, écran par écran, qui écrit ;
- **l'agenda et ses natures** — `devoir` et `conseil` y sont déjà, et un
  événement de ces natures descend dans les emplois du temps ;
- **les trimestres**, en base, qui couvrent l'année sans trou : la déduction du
  trimestre par la date est donc totale ;
- **les matières**, en table, avec un identifiant.

Une chose manque et conditionne le bulletin : **les absences justifiées et non
justifiées**, qui en sont une colonne. C'est le chantier 0.03.1.

## 5. Ce qu'on ne fait pas

- **L'anonymat des copies.** Il se traite hors de l'application ; la saisie se
  fait en clair.
- **Les colles.** Le colloscope est un chantier à lui seul.
- **L'envoi des bulletins aux familles.** Le document se produit et se
  consulte ; à qui et par quel canal il part est une décision qui n'est pas
  prise.
- **Le dessin du bulletin par interface.** Un gabarit d'abord, paramétré par
  les données ; les réglages à l'écran quand le document aura servi.

## 6. Les lots

Chacun se juge sur les quatre points du § 1 : le geste aboutit, le refus se
nomme, l'effet large s'annonce, les états se distinguent.

**Lot 1 — le devoir.** L'événement d'agenda qui le fait naître, son barème, son
coefficient, ses cibles d'harmonisation. Et la matrice de la règle 10 : ce qui
arrive au devoir quand l'agenda change, refus compris, tenue en base et pas
seulement à l'écran.

**Lot 2 — les notes.** Le déroulé de la liste par intention, la saisie en clair
par la scolarité, la distinction entre *non saisi* et *absent*, la demande de
rectification par le professeur.

**Lot 3 — le calcul.** L'harmonisation sur l'épreuve entière, les rangs, les
moyennes par matière. Du calcul pur, éprouvé pour lui-même, qui n'écrit rien.

**Lot 4 — les deux appréciations.** Celle du bulletin, en **liste de cartes** :
une carte par élève, portant l'historique de ses notes de DS, sa moyenne, son
rang, puis le champ où l'on écrit. Celle du devoir, en **grille** : nom, note,
rang dans le DS, et le champ. Si la carte sert les deux sans rien perdre, ils
la partageront.

**Lot 5 — les grilles.** Les barèmes publiés, les grilles que le centre se
fabrique, et la grande vue : tous les élèves, toutes les matières, un sélecteur
de grille qui refait le classement sous les yeux — avec le refus bruyant de la
règle 12 quand une matière exigée manque.

**Lot 6 — le conseil.** Le carrousel sur rendu vivant, le choix et
l'ajustement des coefficients, l'appréciation globale, la clôture, la décision
de passage et l'agrégation de la classe d'arrivée.

**Lot 7 — le bulletin, document officiel.** Le gabarit, la production par
intention de la direction, le gel des chiffres, le jeton d'accès et la
journalisation de la consultation. Il vient **après** le conseil, parce qu'il
en est la conclusion et non le support.

**Lot 8 — recette et clôture.**

## 7. Ce qui reste à trancher

**Les barèmes, un par un.** Ils sont publics, et la règle de transcription est
posée — le coefficient d'une matière est la somme de ceux de ses épreuves.
Restent deux cas que la somme ne tranche pas :

- **une épreuve qui mêle deux matières.** Un « physique-chimie » où la chimie
  tient une question : va-t-elle entière à la physique, ou se partage-t-elle ?
  La partager donne à la chimie un poids que le concours ne lui donne pas ;
- **une épreuve au choix** — informatique *ou* sciences de l'ingénieur. Elle
  ne peut aller qu'à une matière : la porter sur les deux sortirait du
  classement tous ceux qui n'ont pas les deux.

Chaque choix doit se lire **sous sa grille**, et se corriger à l'écran. Et
chaque grille se relève **par filière** : c'est là que les erreurs se logent.

**Quelles filières le centre vise.** Les grilles se posent filière par
filière, et l'écran n'offre que celles des classes visées. Il faut donc savoir
lesquelles poser d'abord — et ce qu'il advient d'une classe pour laquelle
aucune grille n'existe encore : l'écran le dit-il, ou se tait-il ?
