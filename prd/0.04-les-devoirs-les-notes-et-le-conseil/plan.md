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

## 2. Les trente-trois règles du métier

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

**6. Un devoir naît dans l'agenda, et nulle part ailleurs — mais il se publie
par intention.** C'est déjà l'agenda qui programme le temps du centre et qui
sait cocher des classes cibles ; son entrée dans l'écran Devoirs se pose donc
depuis la carte de l'événement, et de là seulement. Les classes ne sont ainsi
écrites qu'une fois, et rien ne peut diverger.

**La publication est un geste à part, sur un bouton à part** — de la même
forme que l'intégration dans les emplois du temps. Un événement se programme
des semaines à l'avance, parfois avant d'être complet ; le publier du même
mouvement rendait l'agenda **bloquant**, puisqu'un enregistrement non conforme
empêchait de poser l'événement. Séparés, l'agenda accepte ce qu'on lui donne,
et **la publication refuse bruyamment** ce qui ne tient pas — pas la bonne
nature, aucune classe visée, une date hors de l'année scolaire, pas de
matière. L'éditeur corrige, et republie.

**Chaque donnée se saisit là où elle est connue.** La **matière** est de
l'événement : le planning du centre la donne semaine par semaine, dès la
programmation. Le **coefficient** ne l'est pas — l'agenda programme du temps,
et ce qui *juge* se règle dans l'écran des devoirs. Le **barème** encore moins :
il se décide avec le sujet, et se saisit avec les notes.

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
| rang | sa place — *périmètre à la règle 15* |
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

Elle se calcule avec **les coefficients que le conseil a retenus** (règle 12).
Le bulletin ne montre aucun coefficient — mais ce sont eux qui l'ont
produite.

**12. Les coefficients vivent dans le conseil. Une grille n'est qu'un moyen
de les charger.**

C'est le point qui désamorce tout le reste. Un barème du catalogue ne décide de
rien, ne s'adopte pas, ne s'attache à rien : il sert à **ne pas saisir quarante
nombres à la main**. On en charge un, les coefficients se déroulent dans la
page, et à partir de là ce sont des nombres du conseil comme les autres.

**Et la liste s'augmente autant qu'elle se corrige.** Éditer, ce n'est pas
seulement changer un chiffre : c'est **ajouter les matières qui manquent**. Un
barème de concours n'a aucune raison de couvrir tout ce que le centre
enseigne — telle matière n'y figure jamais, telle langue n'y figure que sous
certaines formes. La liste de l'en-tête est **celle du conseil**, pas celle
d'une école : elle porte les matières que le centre enseigne, avec les poids
que le conseil leur donne.

Deux conséquences immédiates :

- **la grille d'origine ne bouge jamais.** Ce qu'on modifie, on le modifie
  ici, pour ce conseil ;
- **un conseil tenu ne change plus de chiffres.** Corriger un barème l'an
  prochain ne recompose pas un conseil de l'an dernier.

C'est ce qui rend une moyenne générale **stable et explicable**, condition de
son usage comme pièce officielle : elle dit ce que le conseil a décidé ce
jour-là, et rien d'autre.

Le catalogue, lui, se range par **école et par filière** — `CCMP-MP`,
`CCMP-MPI`, `CCMP-PC`, `CCMP-PSI` : sous le même nom, les mêmes concours n'ont
pas les mêmes épreuves selon la voie. Et il porte une entrée **sur mesure**,
qui part de rien.

**On n'y met que les filières que le centre a** — aujourd'hui **MP** et
**ECS**, et rien d'autre. Relever un barème demande du soin, et un barème
relevé pour une voie qu'on n'ouvre pas est une occasion d'erreur sans
contrepartie. Les premières années n'en ont pas besoin : elles ne présentent
pas de concours.

**13. Un concours liste des épreuves, un centre a des matières. Trois règles
suffisent à passer des unes aux autres.**

**Le coefficient d'une matière est la somme de ceux de ses épreuves.** En MP il
y a deux épreuves de mathématiques : le coefficient de *Mathématiques* est
leur somme.

**C'est la composition du bulletin qui décide des fusions.** Une épreuve qui
mêle deux matières — un « physique-chimie » — se lit dans la liste des
matières du centre : *si le bulletin porte une entrée Chimie*, la chimie pèse
à part, selon son coefficient ; *si le bulletin n'en porte pas*, c'est qu'elle
est fusionnée avec la physique, pratique courante, et son coefficient s'ajoute
à celui de la physique. Aucune table de correspondance à tenir : ce que le
centre note dit ce que le centre distingue.

**Une épreuve au choix ne se compte qu'une fois, et le choix est neutre.** En
MP, deux branches coexistent — option sciences de l'ingénieur par défaut,
option informatique choisie après le premier trimestre de première année ; ceux
qui prennent l'informatique ne suivent plus la SI. Certains concours ont alors
deux épreuves d'informatique : une **commune**, que tout le monde passe, et une
de **spécialité**, que passent les seuls optionnaires, à la place de la SI.
D'autres concours n'ont pas d'informatique commune du tout — elle s'évalue
dans les maths, la physique et la SI.

Pour le bulletin, il suffit de distinguer le coefficient de l'épreuve
**commune** : celui de la **spécialité** vaut celui de la SI, sans quoi le
concours ne serait pas équitable entre les deux branches. **On peut donc
l'ignorer** — l'élève a l'une ou l'autre matière, et elle pèse pareil.

**Les matières du centre ne se subdivisent pas** davantage. On ne distingue pas
l'algèbre de l'analyse dans un DS : le thème suit la période, et se lit dans
son intitulé, pas dans le modèle.

**14. C'est la liste de l'en-tête qui juge, et ses deux écarts ne se traitent
pas pareil.**

- *une matière notée qui n'y figure pas* — elle **n'entre pas dans le
  calcul**, ni au numérateur ni au dénominateur. Elle en est absente parce que
  le conseil ne l'y a pas mise : c'est une décision, pas un oubli du
  logiciel ;
- *une matière qui y figure et que l'élève n'a pas notée* — **refus bruyant**.
  Il n'y a pas de moyenne à rendre : la calculer sans elle donnerait un chiffre
  comparable à rien, et compter zéro punirait sans borne.

Le second cas est celui qui coûte cher : une matière de trop dans la liste
**sort du calcul tous les élèves qui ne l'ont pas**, et déclasse une classe
entière. Il doit se voir, pas se lire dans une case vide.

**15. Le conseil naît dans l'agenda, et sa sélection de classes décide du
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

Et c'est encore elle qui dit quelles grilles s'offrent au chargement : celles
de la filière des classes visées, et rien d'autre.

**16. L'écran du conseil se tient sur du vivant.**

C'est un **carrousel** — un bulletin par écran, on avance élève par élève,
l'appréciation s'enregistre à la frappe. Les coefficients ne sont pas au
premier plan : une entrée *Grille* dans l'en-tête ouvre le catalogue, on en
charge un jeu, il se déroule dans la page, et il s'édite.

**Il se prépare, et il reste vivant.** Ouvrir un conseil demande un calcul sur
toute la sélection. Deux exigences qui paraissent s'opposer et ne s'opposent
pas :

- **préparé à l'avance** — les bulletins se chargent d'un coup, pour
  qu'avancer et revenir soient instantanés devant une équipe ;
- **réactif** — corriger une note met à jour **tous** les bulletins concernés,
  parce qu'elle déplace des rangs. On lit du rendu qui se recalcule, et une
  équipe qui délibère a besoin que ce qu'elle voit soit vrai à la seconde.

Préparer un conseil, ce n'est donc pas figer ses chiffres : c'est réunir ce qui
lui manque et tout charger en une fois. Rien de ce qui se calcule ne se stocke
(règle 3), et c'est cela qui rend la réactivité gratuite.

**17. La clôture n'est pas un clic, c'est un acte collectif.**

Un bulletin se décide **en conseil de classe**, pas par une décision
personnelle, quelle qu'elle soit. C'est une disposition légale, et c'est elle
qui commande la forme de cette étape.

**Tous les professeurs du conseil sont appelés à valider** — tous ceux de
toutes les classes visées —, chacun **depuis son propre compte**, et en
pratique **depuis son téléphone** : cet écran-là se conçoit pour un écran de
main, pas pour un poste de bureau. Chaque validation est **nominative et
datée** ; c'est ce qui fait la valeur du document produit ensuite.

**Le professeur du conseil est celui qui a couramment la charge de la classe
pour sa matière** — celui qui l'enseigne aujourd'hui, pas celui qui
l'enseignait en octobre. C'est lui qui est là, et c'est lui qui répond. Un
départ en cours d'année ne laisse donc aucune validation en suspens.

Le conseil connaît donc trois états, et non deux : *en délibération*, *en
attente des validations*, *clos*.

**Ce qui est clos est clos entièrement.** La clôture ne verrouille pas que les
chiffres : elle ferme **toute édition** — coefficients, appréciation globale,
décision de passage. Plus rien ne se corrige sur un conseil clos.

**18. La clôture se prononce à un seuil, et chaque voix pèse ce que pèse sa
matière.**

Attendre que tout le monde ait cliqué, c'est laisser un absent bloquer les
bulletins de plusieurs classes. Le conseil se clôt donc à une **majorité
pondérée**, et la pondération n'est pas arbitraire : **une voix pèse le
coefficient de la matière de celui qui la donne**, pris tel qu'il apparaît
dans l'en-tête du conseil.

**Le poids appartient à la matière, pas à la personne.** C'est ce qui rend le
reste évident : celui qui tient plusieurs charges dans le même conseil — deux
classes de la même matière, ou deux matières — vote **une fois, du cumul de ce
qu'il porte**. Il ne vote pas plusieurs fois ; c'est la matière qui pèse, et
il en porte plusieurs.

Cela dit quelque chose de juste — celui qui porte le plus de poids dans la
décision d'un élève porte le même poids dans la décision de clore. Et
personne n'en est privé : la liste de l'en-tête porte **toutes** les matières
du centre, celles que le conseil y ajoute comme celles qu'un barème y a
mises (règle 12).

Le **poids appelé** est donc la somme des charges du conseil — le coefficient
d'une matière compté une fois par classe où elle s'enseigne —, et les deux
seuils s'entendent en pourcentage de cette somme.

| | |
| --- | --- |
| **seuil ordinaire** | **deux tiers** du poids appelé (66 %) |
| **le superStaff qui supervise** la première tenue | **poids nul** — il préside, il ne vote pas |

**En cas de litige ou de révision**, une **mesure d'exception** s'ouvre, et
elle est déclenchée par un superStaff.

Elle n'est pas un second barème : **les poids des professeurs ne bougent
pas**, et la somme des coefficients non plus. Ce qui change, c'est que la voix
du superStaff **ajoute cinquante points** au cumul, et que le seuil monte à
**quatre-vingt-dix**.

| | Voie ordinaire | Mesure d'exception |
| --- | --- | --- |
| voix du superStaff | nulle — il préside | **la moitié du poids appelé** |
| seuil | 66 % | **90 %** |
| ce qu'il faut de professeurs | 66 % du poids | **40 % du poids** |

> **Corrigé à l'exécution, et à confirmer.** La règle disait « + 50 points ».
> Pris absolument, le nombre la contredit dès qu'un conseil pèse moins d'une
> soixantaine de points : sur un poids appelé de **3** — constaté en recette
> le 21 sept. 2026 —, cinquante points franchissent seuls un seuil de 2,7,
> alors que la règle garantit que la direction **ne peut rien emporter
> seule**. Les deux invariants qu'elle énonce (seuil 90 %, professeurs 40 %)
> ne tiennent ensemble qu'en lisant la part **proportionnellement**. Sur cent
> points, les deux lectures coïncident — c'est ce qui rendait l'illustration
> trompeuse.

Sur cent points de coefficients : la voie ordinaire demande soixante-six
points de validations professorales ; la mesure d'exception en demande
quarante, le superStaff apportant les cinquante autres.

**Ce n'est donc pas plus de monde qu'il faut, c'est un responsable.** Dans un
litige, réunir les deux tiers peut être précisément ce qui n'est plus
possible : la direction met alors son nom sur la décision et abaisse la barre
des professeurs de deux tiers à deux cinquièmes. Mais **elle ne peut rien
emporter seule** — cinquante ne fait pas quatre-vingt-dix —, et c'est ce qui
garde à la clôture son caractère collectif.

**Ce qui a manqué reste écrit.** Le conseil garde qui a validé, quand, et à
quel poids on s'est arrêté. Un bulletin clos à 71 % ne se lit pas comme un
bulletin clos à 100 %, et cela ne doit pas se deviner.

**20. Le bulletin est un document, pas une vue.** Il se produit après la
clôture, sur des données qui ne bougeront plus, et c'est ce qui fait qu'il fait
foi — un document dont les chiffres changeraient après signature n'en serait
pas un.

La règle 3 n'est pas contredite : rien de ce qui se **calcule** ne se stocke,
et les écrans restent vivants. Le bulletin produit est une **archive** — la
trace de ce qui a été arrêté, ce jour-là, et par qui. Le bouton **Générer les
bulletins** n'apparaît qu'une fois le conseil clos, donc une fois le seuil
atteint (règle 18).

**21. Ce qu'un lien ouvre se déclare, il ne se déduit pas.**

Le centre a un tableau des droits : *quel rôle, quel écran, quelle action*. Il
se lit, il se discute, il s'audite. Mais il ne dit rien des **classes** — et
c'est pourtant de classes qu'il s'agit dès qu'on parle d'un professeur ou d'un
élève.

Aujourd'hui, cette part-là n'est écrite nulle part : elle se déduit du fait
qu'une affectation existe. Le contrôle est bien fait et il tient, mais **la
règle n'existe que dans du code**, et elle a trois défauts qui ne se voient
qu'à l'usage :

- **elle ne se lit pas.** Personne ne peut vérifier « un professeur voit ses
  classes » sans ouvrir un fichier ;
- **elle est d'un seul bloc.** Être affecté ouvre tout ce que les écrans
  exposent de cette classe — c'est pour cela que le cas du remplaçant n'avait
  aucun endroit où exister, et qu'il a fallu lui inventer une date ;
- **elle donne sans qu'on le demande.** Le jour où une affectation servira à
  autre chose qu'enseigner — un co-intervenant, un remplaçant noté à l'avance,
  un nom posé pour la planification — elle ouvrira l'accès en silence.

**Ce qui manque est le jumeau du tableau des droits : *quel lien, quel écran,
quelle action*.**

| Le lien | ce qu'il ouvre |
| --- | --- |
| enseigne cette classe | emploi du temps, appel, notes de la classe |
| enseigne — *et la direction l'a voulu* | et les notes d'avant sa prise de charge |
| étudie dans cette classe | emploi du temps, ses absences, ses notes |

**Une dizaine de lignes, et elles ne changent pas à la rentrée.** C'est tout
l'intérêt : ce sont les **natures de lien** qui s'y déclarent, pas les classes.
Mettre les classes dans un tableau de droits obligerait à le reprendre chaque
septembre, et une classe nouvelle serait invisible tant que personne n'aurait
ajouté ses lignes — sans compter qu'on dirait à deux endroits qui enseigne
quoi, et que les deux finiraient par se contredire.

L'affectation reste donc la seule source de « qui enseigne où ». Ce qu'on
ajoute, c'est la phrase qui manquait : **ce qu'un tel lien donne le droit de
voir.**

*Cela ajoute un troisième plan aux deux que le centre s'est donnés. Le porter
dans les fondations est une décision à part ; ce chantier l'éprouve d'abord.*

**22. Une classe se transfère d'un professeur à l'autre, en un seul geste.**

Un professeur qui arrive — à la rentrée ou en cours d'année — reçoit son
inscription, et **la classe qu'il prend en charge est retirée au sortant du
même mouvement**. Rien ne change pour un professeur déjà inscrit qui prend une
classe de plus : elle entre dans sa liste et sort de celle de l'autre.

**Un seul geste, et c'est une condition, pas un confort.** Une classe n'a qu'un
professeur par matière et par année, et la base le tient. Donner d'abord la
classe au nouveau est donc refusé tant que l'ancien l'a encore — l'ordre
naturel ne marche pas. Le transfert doit être un mouvement, pas deux, sans quoi
l'écran oblige à défaire avant de faire, et l'on se retrouve un instant avec une
classe sans professeur.

**Et l'accès suit du même mouvement**, puisque c'est le lien qui l'ouvre
(règle 21) : transférer la classe transfère ce qu'elle donne à voir, sans
qu'on ait rien d'autre à faire.

**23. Un remplaçant ne voit pas d'office ce qui s'est passé avant lui — cela se
donne.**

Qui reprend une classe en cours d'année doit pouvoir lire les notes qui
précèdent son arrivée : sans elles, il tient une appréciation de trimestre sur
un tiers des faits, et il devra pourtant la signer. Mais ce n'est pas un droit
qui s'ouvre tout seul : **c'est la direction qui le donne, par intention**, au
moment où elle pose l'affectation. La clause vit donc sur l'écran
d'inscription, là où le remplacement se décide.

**Et c'est pour cela que l'affectation doit dire depuis quand.** L'accès à la
classe suit le transfert, on vient de le voir ; sans **date de prise de
charge**, il n'y aurait aucune frontière entre ce que le nouveau venu a suivi
et ce qui s'est joué avant lui — la clause n'aurait rien à ouvrir, puisque tout
serait déjà ouvert. Une date sur l'affectation suffit : il n'y a pas besoin de
garder celle du sortant, la trace de son retrait en dit assez.

*Ce qui se passe ensuite ne regarde pas l'application* : le remplaçant endosse
la responsabilité de ce qu'il signe, s'accorde avec le sortant s'il le faut, et
peut exiger la révision de copies pour se faire une opinion propre avant le
conseil. Cela se règle entre personnes, et l'écrire dans le logiciel ne
l'aiderait pas.

**24. Le professeur garde la plume sur l'appréciation — et il y en a deux.**
C'est l'exact pendant de la règle 1 : il perd la plume sur les notes, il la
garde sur le commentaire. Les deux s'écrivent dans la même position — **un
champ modifiable posé à côté de chiffres qui ne le sont pas**.

*Celle du bulletin* se fait une fois par trimestre et par matière, sur la base
des notes, avant le conseil. C'est la sixième colonne.

*Celle du devoir* se fait DS par DS. Elle est moins formelle, et c'est sa
valeur : elle porte les conseils pédagogiques qu'un élève peut suivre pendant
qu'il s'en souvient encore.

**25. Au troisième trimestre, le conseil décide du passage, et la classe qui se
forme n'est pas toujours la sienne.** Une classe d'élite rassemble des élèves
venus de plusieurs classes : c'est le dernier conseil de chacune qui désigne
ses candidats, mais la classe qui en naît est transversale.

Une décision est donc prise par *un* conseil, pour *un* élève, vers *une*
classe de destination qui n'est pas celle du conseil — et l'effectif de la
classe d'arrivée s'agrège après, sans jamais bloquer un conseil qui attendrait
les autres.

**26. Le correcteur se constate à la saisie, ligne par ligne.** Il appartient
à la **copie**, et non au devoir — et ce n'est pas un choix d'interface, c'est
ce que le métier impose. La chaîne se lit en quatre temps, et chacun ferme une
porte :

1. **le centre peut pratiquer l'anonymat.** Il se traite hors de l'application
   (§ 5), mais il ne la laisse pas indemne pour autant ;
2. **un élève n'est donc connu qu'au moment de la saisie.** Avant, il n'y a
   que des copies sans nom — et **rien à quoi rattacher un correcteur** ;
3. **le correcteur se note parce qu'il faudra le retrouver.** Un élève
   réclame ; il faut dire qui a corrigé. C'est une information d'**après**, et
   c'est son seul emploi ;
4. **un professeur n'a pas besoin de savoir ce qu'il *va* corriger.** Il
   reçoit des copies physiques, il corrige, il rend. C'est le staff qui
   saisit.

D'où : aucune répartition annoncée d'avance, aucune liste d'affectation de
copies, et **le champ sur la ligne de note**, rempli avec elle.

**La liste est fermée** — les professeurs responsables de la matière dans les
classes que le devoir vise — pour la même raison que celle des matières : un
champ libre laisserait entrer « M. Bennani », « Bennani » et « bennani » comme
trois correcteurs, et le jour où l'on cherchera qui a corrigé, on n'en
trouverait qu'un tiers.

**Elle est la même pour toutes les copies de l'épreuve, et ne se restreint pas
à la classe de l'élève** : les copies se brassent, et le professeur d'une
classe corrige celles d'une autre. C'est le genre de déduction qu'on refait
par réflexe.

*Corriger à plusieurs ne divise pas l'épreuve* : l'harmonisation porte sur le
devoir entier et toutes ses classes (règle 4), quel que soit le nombre de
mains qui ont noté.

**27. Une moyenne se calcule sur une grille de coefficients, et il y en a
deux.** Le plan n'en portait qu'une, et c'est un manque du métier — relevé par
Sadik le 20 sept. Les devoirs d'une matière **ne se valent pas** : deux DS et
un concours blanc ne pèsent pas pareil dans la moyenne du trimestre. Il faut
donc une grille **avant** la moyenne de matière, comme il en faut une avant la
moyenne générale.

Chacune se nomme par **ce qu'elle pèse**, et non par l'écran qui la montre :

| | ce qu'elle pondère | où elle se règle |
| --- | --- | --- |
| les **coefficients de devoir** | les DS d'une matière, entre eux, pour un trimestre | l'en-tête de la grille de cette matière, dans *Moyennes* |
| les **coefficients de matière** | les matières, entre elles, pour la moyenne générale | le conseil (règle 12) |

**Le coefficient est une propriété du devoir**, pas de la vue : un DS pèse le
même poids quelle que soit la classe qui le regarde. Il se **règle** dans
*Moyennes* parce que c'est là qu'on en voit l'effet, et nulle part ailleurs.

**Un coefficient vaut 1,00 par défaut.** C'est le cas courant, et l'exiger
obligerait à saisir autant de nombres qu'il y a de DS pour obtenir ce que tout
le monde attend.

**28. Une moyenne n'est pas une donnée de la base — jusqu'à ce qu'on la gèle.**

Elle se **calcule dans la page**, après qu'on a posé ou changé les
coefficients. Autrement, à quoi servirait de pouvoir les changer ? Un bouton
**Appliquer** la recalcule, plutôt qu'un rafraîchissement à chaque frappe qui
ferait clignoter la colonne.

Un **second** geste, global à la page, l'**enregistre**. Il écrase ce qui s'y
trouvait déjà : une moyenne gelée deux fois ne coexiste pas avec elle-même.

> **Ce n'est pas une entorse à la règle 3, c'est un gel.** La règle 3 interdit
> de *cacher* un calcul, parce qu'il se périmerait en silence. Ici, geler est
> l'acte par lequel le conseil arrête ses chiffres — le même geste que la
> production du bulletin (règle 20), et il se date comme elle.

**Tant que rien n'est gelé, aucune moyenne n'entre au bulletin.** Beaucoup de
bulletins de prépa n'en portent pas ; **y mettre une moyenne générale est
l'exception**, pas la règle. Le reste du temps, l'écran des moyennes sert à
**suivre les notes dans la durée**, et rien de plus.

**29. Les professeurs d'une classe forment une équipe.** Ils préparent les
mêmes élèves au même concours ; ce que fait la classe en physique regarde
celui qui l'a en maths. Le professeur reçoit donc les moyennes de **toutes les
matières de ses classes**, et **sa barre de filtre reste ouverte** pour qu'il
puisse se ramener à la sienne.

C'est une **révision** de ce que le lot 4.1 avait posé — la page filtrée
d'office sur sa matière, barre masquée. La restriction était juste sur la
forme et fausse sur le fond : elle traitait un professeur comme un intrus chez
ses propres élèves. Ce qui demeure : **la classe reste la limite**. Il ne voit
rien des classes qu'il n'a pas, et la saisie ne lui est toujours pas ouverte
(règle 1).

**30. Une grille trouée ne se gèle pas.** Si une copie n'a ni note ni absence,
c'est qu'on ne sait pas encore ce qu'elle vaut — et une moyenne calculée
dessus ferait peser sur l'élève un devoir qu'on a seulement oublié de saisir.
*Moyennes* **refuse alors d'enregistrer la grille fautive**, et désigne
**précisément la case** : cet élève, ce devoir.

> Un refus qui dirait « grille incomplète » sans dire où obligerait à relire
> trente lignes à l'œil. Le refus **nomme**, ou il ne sert à rien.

**Un trou, ce n'est pas une absence.** L'absence se saisit, elle se déclare
dans *Saisie des notes*, et elle est une réponse (règle 5). Le vide n'en est
pas une : c'est l'aveu qu'on n'a pas fini.

**Le conseil applique la même exigence un cran plus haut** : il ne clôt pas
sur une matière dont la moyenne manque. Même raison, même refus nommé.

**31. Ce qui se gèle se dégèle.** Sans cela, **blocage garanti** : une grille
gelée puis corrigée — une note retirée le temps d'une vérification — devient
trouée, le regel se refuse (règle 30), et le chiffre périmé reste au bulletin
sans que rien puisse l'en retirer.

Dégeler n'est pas corriger : c'est **rendre la grille à son état d'avant le
conseil**, celui où la moyenne se calcule et ne s'écrit nulle part. C'est le
même droit que geler — qui arrête les chiffres peut les relâcher —, et cela se
trace comme le gel.

**32. Publier un devoir le pose aussi à l'emploi du temps.** L'agenda portait
deux boutons — *intégrer à l'EDT* et *publier dans Saisie* —, et rien
n'obligeait à presser les deux. Résultat constaté en base le 21 sept. 2026 à
9h50 : **38 périodes de devoir sur 40 sans aucune séance**.

> Sadik les a intégrées à la main dans l'heure qui a suivi. C'est exactement
> ce que la règle supprime : un rattrapage manuel qu'il faut penser à faire,
> et dont l'oubli ne se voit qu'au moment où l'appel manque.

Un devoir sans séance n'est pas un demi-devoir, c'est un devoir **qu'on ne
peut pas surveiller** : pas de séance, donc pas d'appel, donc pas d'absence, et
l'élève qui ne compose pas n'existe nulle part. Publier fait donc les deux,
d'un seul geste : **un devoir est systématiquement lié à ses séances**.

> Le bouton d'intégration reste, pour ce qui n'est pas un devoir — un atelier,
> une concentration, un conseil.

**33. L'absence à un devoir se constate par l'appel, pas par une case.**
Pendant un DS, **la surveillance revient à la scolarité** : les professeurs
n'y assistent pas. C'est donc elle qui relève les absents, et il lui faut
l'appel.

**Mais pas sur l'écran des absences**, qui lui sert à justifier et à suivre le
bilan : le geste appartient au devoir, et le bouton vit dans **l'en-tête du
devoir**, dans *Saisie des notes*. La règle 29 n'est pas contredite — l'appel
quitte l'écran des absences pour la scolarité, il ne revient pas.

**La case à cocher de chaque ligne disparaît.** Elle écrivait une absence
**hors du sous-système des absences** : invisible aux justifications,
invisible au bilan, invisible aux parents. Deux façons de dire la même chose,
dont une seule comptait.

> **Une seule plume sur l'absence** : l'appel. La colonne `notes.absent`
> demeure — l'harmonisation, les rangs et les trous la lisent —, mais
> **l'appel seul l'écrit**. Un appel ne recouvre jamais une copie qui porte
> déjà une note : ce serait effacer une correction, et l'écart se montre
> plutôt qu'il ne se tranche.

**La feuille d'appel d'un devoir nomme les classes.** Un DS en vise plusieurs,
et une liste de quatre-vingt-dix noms d'affilée ne se relève pas. Une section
pliable par classe, parce que le surveillant tient une salle à la fois.

## 3. Le bulletin, la donnée la plus sensible du centre

> **Ni les professeurs ni les élèves ne voient les bulletins.** Scolarité et
> direction, exclusivement.

Écran réservé, **journalisé à la consultation autant qu'à l'écriture**, et le
document jamais servi depuis une adresse devinable — un jeton à usage unique,
qui expire, lié à la session. Aucun envoi automatique tant que la remise n'est
pas tranchée.

**Produire les bulletins est un acte de la direction**, et un acte qui se
date : il arrête les chiffres. Ce qui se lit pendant le conseil n'est pas ce
document — c'est une vue, et elle bouge (règle 16).

## 4. Ce sur quoi le chantier s'appuie

Quatre choses sont déjà posées et ne sont pas à refaire :

- **les rôles**, et le tableau qui dit quel rôle ouvre quel écran ;
- **la portée** — quelles classes regardent une personne —, qui existe et qui
  tient, mais qu'il reste à **déclarer** plutôt qu'à déduire (règle 21) ;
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
- **La distribution des bulletins.** Le document se produit et se consulte
  ici ; à qui il part, par quel canal et avec quelle preuve de remise fait le
  chantier **0.04.1**.
- **Le dessin du bulletin par interface.** Un gabarit d'abord, paramétré par
  les données ; les réglages à l'écran quand le document aura servi.
- **L'édition du catalogue de barèmes.** Il se remplit avec le chantier ; le
  définir à l'écran viendra plus tard, dans les Paramètres, à la charge de la
  direction. En attendant, l'entrée sur mesure d'un conseil suffit à tout ce
  que le catalogue ne couvre pas.
- **Un tableur dans l'application.** Il rendrait la saisie plus souple, et la
  licence n'est pas l'obstacle — plusieurs sont en MIT ou Apache. L'obstacle
  est la **formule** : la règle 3 dit que rien de ce qui se calcule ne se
  stocke, parce qu'harmoniser une copie déplace toute l'épreuve. Une colonne
  de formules produirait justement des nombres qui ont l'air d'autorité et que
  plus rien ne recalcule quand une copie est revue. Le tableur est le bon
  outil **dehors** — c'est à cela que sert l'import.

## 6. Les lots

Chacun se juge sur les quatre points du § 1 : le geste aboutit, le refus se
nomme, l'effet large s'annonce, les états se distinguent.

**Lot 1 — le devoir.** L'événement d'agenda qui le fait naître, son barème, son
coefficient, ses cibles d'harmonisation. Et la matrice de la règle 10 : ce qui
arrive au devoir quand l'agenda change, refus compris, tenue en base et pas
seulement à l'écran.

**Lot 2 — la portée déclarée, et le transfert d'une classe.** Un défaut à
corriger avant tout le reste : l'écran d'inscription doit transférer une classe **en un geste**, la
retirer au sortant et la donner au nouveau. Il y gagne la **date de prise de
charge** et la **clause d'accès aux notes antérieures** (règles 22 et 23).
Et le **tableau des liens** de la règle 21 : ce qu'un lien ouvre, écrit là où
on peut le lire.

Il est en amont de tout le reste, et pour deux raisons : sans la date, la
clause n'a pas de frontière à tracer ; et sans le tableau des liens, chaque
écran des lots suivants réinventerait sa propre réponse à « qui voit quoi ».

**Lot 3 — les notes.** Le déroulé de la liste par intention, la saisie en clair
par la scolarité, la distinction entre *non saisi* et *absent*, la demande de
rectification par le professeur, et l'accès borné du remplaçant. C'est lui qui
fixe les champs de la grille, donc lui qui pose le **correcteur** de chaque
copie (règle 26).

**Et c'est lui qui rend l'écran des devoirs utile.** Sans le déroulé, cet
écran redit l'agenda et ne sert à rien : tout ce qu'il montre est déjà là-bas.

Deux choses s'y décident, parce qu'une filière porte **vingt-neuf DS** dans
l'année et qu'une liste à plat n'en tient pas la moitié :

- **un seul DS déroulé à la fois.** Deux grilles ouvertes côte à côte, ce sont
  soixante lignes de saisie sans savoir laquelle on remplit ;
- **un filtre en en-tête**, et non un découpage imposé du temps. Matière,
  classe, période, trimestre, correcteur — ce qui a un sens pour qui cherche.
  Découper d'office par trimestre suppose qu'on sait ce qu'on cherche ; le
  filtre laisse la question ouverte.

**En option, à côté du déroulé : l'aller-retour tableur.** Un bouton exporte le
modèle — une ligne par élève de l'épreuve, toutes classes visées — et un autre
le réimporte rempli. La scolarité travaille alors dans l'outil où elle est
déjà rapide, et l'application ne garde que le résultat.

**L'appariement se fait sur un identifiant stable, jamais sur le nom.** Deux
homonymes existent dans un centre, et retaper les noms ferait de l'affichage la
source — la faute qu'on vient de réparer sur les matières. Un nom inconnu au
retour est un **refus nommé**, pas une ligne ignorée en silence.

**Lot 4 — le calcul.** L'harmonisation sur l'épreuve entière, les rangs, les
moyennes par matière. Du calcul pur, éprouvé pour lui-même, qui n'écrit rien.

**Lot 4.1 — les devoirs quittent le temps, et gagnent leurs moyennes.**
*Inséré après coup* : le plan ne portait pas la grille des devoirs (règle 27),
et aucun écran ne permettait donc de calculer la moyenne d'une matière.

**Une section à eux, et deux modules dedans.** L'écran des devoirs n'a rien à
faire dans *Le temps* : le temps programme, les devoirs jugent.

| | ce qu'il fait | qui le voit |
| --- | --- | --- |
| **Saisie** | la porte d'entrée de toutes les notes, et la rampe de leur rectification | la scolarité **seule** |
| **Moyennes** | les notes rangées classe par classe, une grille par matière | la scolarité, et le professeur **en lecture** |

**L'écran actuel devient *Saisie* sans changer de métier** : il reste la porte
d'entrée des notes et la rampe des rectifications. Il garde ce qui concerne la
**correction de l'épreuve** — le barème, et la fourchette d'harmonisation, qui
se décident quand les copies sont là. Il **perd le coefficient**, qui n'a rien
à y faire : on ne voit pas son effet sur une feuille d'épreuve, on le voit sur
une moyenne.

**La grille des moyennes.** Une par matière et par classe ; elle rassemble
tous les DS de la matière, un par colonne. Son **en-tête porte les
coefficients**, modifiables, à 1,00 par défaut. Sa **dernière colonne est
calculée dans la page** — elle ne vient pas de la base —, et **Appliquer** la
recalcule après un changement de coefficients.

**Enregistrer** est le second geste, global à la page : il gèle les moyennes
en base et écrase celles qui s'y trouvaient. Il ne sert qu'en préliminaire au
conseil.

> **Retiré à l'exécution, lot 8-9 (2026-09-22).** Ce paragraphe gelait une
> **sortie** — la moyenne d'une matière, agrégée. Sadik a corrigé : « La
> moyenne ne doit pas elle-même exister comme une valeur dans la base pour
> être gelable. Elle doit être recalculée au moment de son import dans le
> bulletin. Geler les bulletins revient donc à geler les tuples formés des
> notes et de leurs coefficients. » — c'est la règle 3 poussée à son point
> juste : on gèle l'**entrée la plus fine**, jamais une sortie qu'on aurait pu
> recalculer.
>
> `moyennes_gelees` est retirée de la base, avec le bouton *Enregistrer* et
> son **Dégeler** de cette page. Le gel se fait désormais **à la clôture du
> conseil** (§3, lot 8) : une table `conseils_notes_gelees` arrête, par élève
> et par devoir, la note déjà harmonisée et le coefficient qui pesait à cet
> instant — jamais la moyenne elle-même, toujours recalculée à la lecture. Le
> bulletin ne se compose qu'une fois le conseil clos, et lit ces tuples, pas
> `notes`. *Moyennes* reste un **aperçu vivant**, sans acte de gel : elle
> continue de montrer les trous (règle 30) en préparation, mais ne les refuse
> plus elle-même — c'est la clôture du conseil qui les refuse, au même refus
> nommé.

**Un filtre en en-tête**, sur le patron de celui de *Saisie*.

**Ce que la répartition résout.** La saisie n'est pas du ressort du
professeur : le module ne lui est pas montré. Les coefficients se communiquent
à la scolarité, seule habilitée à les modifier. Et la question restée en
suspens — *un professeur voit-il les résultats des autres classes ?* — se règle
ici sans toucher aux droits : sa page est **filtrée d'office sur ses classes**.

> **Révisé après recette (règle 29).** Le lot a d'abord restreint la page à
> **sa matière**, barre de filtre masquée. C'était une erreur de métier : les
> professeurs d'une classe forment une équipe. Il reçoit **toutes les matières
> de ses classes**, et la barre de filtre lui est rendue. Corrigé au lot 4.2.

**Lot 4.2 — les reprises demandées après recette.** *Inséré après coup* : ce
que la mise en ligne du lot 4.1 a fait apparaître, et que le plan ne pouvait
pas deviner. Cinq reprises, dont deux touchent au métier et trois à la forme.

**Le professeur retrouve ses collègues** (règle 29) : sa page porte toutes les
matières de ses classes, barre de filtre rendue.

**Le gel exige une grille pleine** (règle 30) : refus nommé, désignant élève
et devoir, et l'écran marque les cases fautives plutôt que de renvoyer à une
relecture à l'œil.

**Dégeler** (règle 31), sans quoi une grille corrigée reste bloquée sur un
chiffre périmé.

> **Portées au conseil, lot 8-9 (2026-09-22).** Ces deux règles visaient le
> gel de *Moyennes*, retiré (note ci-dessus). Elles restent vraies, un cran
> plus haut : la clôture d'un conseil refuse nommé sur une grille trouée ou
> une matière sans moyenne (règle 30), et la mesure d'exception rouvre un
> conseil clos — vidant tuples et validations pour un nouveau tour (règle 31)
> —, exactement comme *Moyennes* l'aurait fait pour une seule grille.

**L'appel disparaît de l'écran des absences pour la scolarité.** Faire l'appel
est un geste de classe, devant les élèves : la scolarité ne l'a jamais fait et
ne le fera pas. Le bouton lui proposait une action sans objet.

**Les absences gagnent un filtre par élève**, en saisie qui se complète : ses
classes pour le professeur, toutes pour la scolarité. Sur une liste de
plusieurs centaines de lignes, chercher un élève à l'œil est le travail que
l'écran doit faire. **Il ne touche pas à l'appel** : faire l'appel porte sur
une classe entière, et un appel filtré serait un appel faux.

**La nomenclature suit ce que les écrans sont devenus** : la section
*Les devoirs* devient **Scolarité**, *Les absences* la rejoint en quittant
*Le temps*, et *Saisie* devient *Saisie des notes*. Une section qui porte
l'appel, les absences, la saisie et les moyennes ne parle plus des devoirs —
elle parle de la scolarité.

**Lot 4.3 — l'appel du devoir.** *Inséré après coup* : la scolarité surveille
les DS, et n'avait aucun moyen d'y relever les absents.

**Publier intègre** (règle 32), et les 38 devoirs déjà publiés sans séance se
réparent.

**Le bouton *Faire l'appel* entre dans l'en-tête du devoir** (règle 33), avec
la mécanique existante — elle ne change pas, elle se répète par classe.

**La feuille d'appel nomme les classes** et se plie par section.

**Les cases à cocher quittent la liste déroulée** : l'appel est désormais la
seule plume sur l'absence, et il descend dans `notes.absent`.

**Le déroulé se relit sur un téléphone** : l'intitulé de classe prend sa
propre ligne aux petites largeurs, au lieu d'une colonne qui mange l'espace.

**Lot 5 — les deux appréciations.** Celle du bulletin, en **liste de cartes** :
une carte par élève, portant l'historique de ses notes de DS, sa moyenne, son
rang, puis le champ où l'on écrit. Celle du devoir, en **grille** : nom, note,
rang dans le DS, et le champ. Si la carte sert les deux sans rien perdre, ils
la partageront.

**Lot 6 — le catalogue des barèmes.** Les coefficients publiés des filières du
centre — **MP et ECS**, rien d'autre —, rangés par école et par filière, plus
l'entrée sur mesure. Rien qui décide : de quoi charger sans ressaisir. Et
l'éditeur qui va avec, qui doit savoir **ajouter une matière** autant que
corriger un nombre — sans quoi tout le reste tombe.

**Lot 7 — le conseil.** Le carrousel sur rendu vivant, le chargement puis
l'édition des coefficients dans la page, l'appréciation globale, la décision de
passage, l'agrégation de la classe d'arrivée.

**Lot 8 — la clôture collective.** Les trois états du conseil, l'écran de
validation **conçu pour un téléphone**, les validations nominatives et datées,
le décompte pondéré et ses deux seuils, la réouverture par la mesure
d'exception. C'est un lot à soi : ce n'est pas un bouton
de plus sur l'écran du conseil, c'est une procédure à plusieurs, et elle porte
la valeur légale de tout ce qui suit.

**Lot 9 — le bulletin, document officiel.** Le gabarit, la production par
intention de la direction, le gel des chiffres, le jeton d'accès et la
journalisation de la consultation. Il vient **après** la clôture, parce qu'il
en est la conclusion et non le support.

**Lot 10 — recette et clôture du chantier.**

## 7. Ce qui se décidera en exécution

**Plus rien n'attend d'arbitrage.** Ce qui suit se tranchera en construisant,
et se montrera au fur et à mesure.

**Le relevé des barèmes** (lot 6). Ils sont publics et les règles de
transcription sont posées — somme des épreuves d'une matière, fusion selon la
composition du bulletin, coefficient de spécialité ignoré. Reste le travail
lui-même, école par école, pour les deux filières du centre. Chaque choix se
lira sous son barème et se corrigera à l'écran.

**Le rendu du document** (lot 9). Un bulletin est un document paginé, et un
trimestre en fait quelques centaines. L'outil de composition sera à choisir,
à éprouver sur cette machine — rien ne l'y a encore été — et à épingler comme
le sont les autres briques extérieures. Son installation demande un geste que
l'agent ne fait pas seul.
