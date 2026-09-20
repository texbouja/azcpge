# 0.04 — Les devoirs, les notes, les grilles et le conseil de classe

*Le chantier qui porte la sortie de tout l'édifice : un devoir a lieu, des
copies reviennent, des moyennes se lisent, et un conseil décide.*

## 1. Ce qu'on reprend, et d'où ça vient

cpgesis n'a **aucune donnée** dans ces tables. Elle a le reste, et le reste est
considérable : trois mille cinq cents lignes de règles écrites, commentées et
éprouvées, dont l'essentiel vient de vos arbitrages des 12 et 14 septembre.

| Ce qui existe chez cpgesis | |
| --- | --- |
| le calcul des notes et des moyennes | 198 lignes, 146 d'épreuves |
| le classement sous une grille | 215 lignes, 188 d'épreuves |
| les quatre barèmes de concours MP | 262 lignes, 286 d'épreuves |
| les devoirs et les notes, en base | 723 lignes |
| les moyennes par matière | 268 lignes |
| les grilles du centre | 289 lignes |
| les appréciations | 231 lignes |
| le gabarit du bulletin | un fichier Typst |

**C'est cela l'objet du portage, et rien d'autre.** Il n'y a pas de reprise de
données à faire, donc pas de recomptes pour la contrôler : la seule preuve que
le portage est juste, c'est que vous relisiez les règles telles qu'elles
ressortent ici. Ce plan est donc plus long que les autres — il est la relecture.

## 2. Les douze règles du métier

Elles sont toutes de vous, et aucune ne se devine. Les voici telles que le code
de cpgesis les porte, pour que vous puissiez dire si elles tiennent encore.

**1. La saisie des notes revient à la scolarité.** Le professeur lit, il
n'écrit pas.

> **Il ne perd pas la vue, il perd la plume.**

*La règle tient, sa raison a changé.* cpgesis l'appuyait sur l'anonymat : les
copies mélangées, un correcteur qui ne reçoit pas celles de ses classes, un
nom qu'il ignore au moment où il note — il ne *pouvait* pas saisir. Sadik,
20 sept. : **l'anonymat sort de l'application**, il se traite dehors, et la
saisie se fait en clair. Ce qui reste est donc un **partage des tâches** du
centre, pas une impossibilité matérielle. Il se tient toujours, et il commande
les mêmes écrans.

**2. D'où la demande de rectification.** Le professeur voit une note qui lui
paraît fausse : il la signale, la scolarité tranche. Deux personnes qui
corrigent la même note finissent par se contredire, et le conflit se règle
entre humains, pas entre versions.

**3. Rien de ce qui se calcule ne se stocke.** Ni la note ramenée sur 20, ni la
moyenne, ni le rang. La raison est dans le calcul : l'harmonisation d'une copie
dépend des extrêmes de l'épreuve, donc **corriger une copie après réclamation
déplace toute la classe**. Un nombre écrit en base resterait celui d'avant, et
personne ne saurait dire lequel des deux est vrai. Seule la note brute se
stocke — c'est la seule chose que le correcteur ait écrite.

**4. L'harmonisation porte sur l'épreuve entière, jamais sur la classe qu'on
regarde.** L'épreuve, c'est **le devoir et toutes les classes qu'il vise** :
la collecte des notes et l'harmonisation se font sur la liste complète de
leurs élèves. Harmoniser classe par classe paraît naturel et donnerait quatre
échelles différentes, sous lesquelles le rang du niveau ne veut plus rien
dire.

**5. Une absence n'est pas un zéro.** Elle sort du numérateur et du
dénominateur, elle n'a pas de rang, et elle n'entre pas dans les extrêmes qui
fixent l'échelle. Une copie jamais rendue tirerait l'harmonisation vers le bas
et donnerait à toute la classe une note que personne n'a méritée. Ce qui manque
relève de l'assiduité, qui a sa propre colonne au bulletin.

**6. Un devoir porte les classes que la scolarité lui donne — et c'est ce
choix, et lui seul, qui le rend commun.** Rien dans le code ne distingue un DS
commun d'un DS de classe : quatre classes cochées font un DS commun, une seule
fait un DS de classe, et c'est le même objet dans les deux cas.

Cela compte parce que **le DS commun n'est pas pratiqué partout** (Sadik,
20 sept.). Une application qui le porterait en dur serait à défaire dans le
premier centre qui ne le pratique pas ; ici il n'y a rien à défaire, il y a
une case à ne pas cocher.

Le devoir se **programme** dans l'agenda comme le reste du temps du centre :
c'est de là qu'il tire sa date et qu'il apparaît dans les emplois du temps des
élèves. Les classes, elles, se choisissent **une fois, sur le devoir** — les
recopier à deux endroits serait les faire diverger.

**7. Le trimestre ne se saisit pas, il se déduit** de la date de la période.
Le demander au formulaire ouvrirait la porte à un DS du 10 décembre rangé dans
le premier trimestre par distraction.

**8. Le bulletin de prépa n'a ni coefficient ni moyenne générale.** Les
matières sont autonomes. Six colonnes pour chacune :

| | |
| --- | --- |
| moyenne de l'élève | la sienne, dans cette matière |
| rang | sa place dans la classe, matière par matière |
| moyenne de la classe | le repère |
| moyenne minimale | l'étendue basse |
| moyenne maximale | l'étendue haute |
| appréciation | celle du professeur de la matière |

Puis, sur le document entier : les **absences** justifiées et non justifiées
distinguées, une **appréciation globale** écrite par le conseil, et au
troisième trimestre seulement, la **décision de passage**.

**9. Les coefficients appartiennent aux concours, pas au bulletin.** Chaque
école a sa grille, par filière, et elles sont publiques. Le bulletin les
ignore ; le **conseil** peut en adopter une pour départager. Une grille est une
**lentille** : en changer refait le classement sous les yeux et n'écrit rien.

**10. Le conseil est souverain, et ce qui est clos ne se réécrit plus.** Un
conseil par trimestre et par classe. L'écran est un carrousel — un bulletin par
écran, on avance élève par élève, l'appréciation s'enregistre à la frappe.

**11. Le professeur garde la plume sur l'appréciation — et il y en a deux.**
C'est l'exact pendant de la règle 1 : il perd la plume sur les notes, il la
garde sur le commentaire. Les deux appréciations s'écrivent dans la même
position — **un champ modifiable posé à côté de chiffres qui ne le sont
pas** — et elles ne servent pas à la même chose.

*Celle du bulletin* se fait **une fois par trimestre et par matière**, sur la
base des notes, **avant le conseil de classe**. C'est la sixième colonne du
bulletin.

*Celle du devoir* se fait **DS par DS**. Elle est moins formelle, et c'est sa
valeur : elle porte les conseils pédagogiques qu'un élève peut suivre pendant
qu'il s'en souvient encore. Elle n'attend pas le trimestre.

**12. La MP\* est transversale, et c'est elle qui commande le modèle.** Elle
rassemble les meilleurs éléments de **toutes** les MPSI : le dernier conseil de
chaque MPSI désigne ses candidats, mais la classe qui se forme n'est celle
d'aucun conseil. Une décision est donc prise par *un* conseil, pour *un* élève,
vers *une* classe qui n'est pas la sienne — et l'effectif de MP\* s'agrège
après, sans jamais bloquer un conseil qui attendrait les autres.

## 3. Le bulletin, la donnée la plus sensible du centre

> **Ni les professeurs ni les élèves ne voient les bulletins.** Scolarité et
> direction, exclusivement.

Écran réservé, **journalisé à la consultation autant qu'à l'écriture**, et le
document jamais servi depuis une adresse devinable — un jeton à usage unique,
qui expire, lié à la session. Aucun envoi automatique tant que la remise n'est
pas tranchée.

## 4. Ce qui change parce que le SIS n'est plus dehors

Le portage n'est pas une recopie. Quatre choses ont bougé depuis cpgesis, et
elles simplifient toutes :

- **les rôles et la portée sont posés.** Qui voit quelles classes est déjà
  répondu (0.03.1) ; il n'y a plus qu'à dire, écran par écran, qui écrit ;
- **les périodes existent**, et les natures `devoir` et `conseil` sont déjà
  dans leur vocabulaire. Un conseil de classe descend déjà dans les emplois du
  temps ;
- **les trimestres sont en base** et encadrent l'année sans trou : la déduction
  du trimestre par la date est donc totale ;
- **les matières sont une table**, avec un identifiant. cpgesis les portait en
  texte libre sur chaque ligne. C'est la seule différence structurelle qui
  demande du travail, et elle va dans le bon sens.

Une chose manque encore et conditionne le bulletin : **les absences justifiées
et non justifiées**, qui sont une de ses colonnes. C'est le chantier 0.03.1, en
cours.

## 5. Ce qu'on ne fait pas

- **L'anonymat des copies.** Il se traite hors de l'application, et la saisie
  se fait en clair. C'est un sous-système entier qui sort du périmètre —
  cpgesis prévoyait une table d'anonymat et une distribution aveugle des
  copies.
- **Les colles.** Le colloscope reste un chantier à lui seul.
- **L'envoi des bulletins aux familles.** Le document se produit et se
  consulte ; à qui et par quel canal il part est une décision qui n'est pas
  prise, et un chantier de notifications qu'on n'a pas ouvert.
- **Le dessin du bulletin par interface.** Un gabarit générique d'abord,
  paramétré par les données. Les réglages à l'écran viendront quand le document
  aura servi une fois.

## 6. Les lots

**Lot 1 — le devoir et sa note.** Le devoir, **ses classes**, sa date, son
barème, son coefficient, ses cibles d'harmonisation ; la saisie des notes par
la scolarité, en clair, sur la liste des élèves de toutes les classes cochées ;
la demande de rectification par le professeur.

**Lot 2 — le calcul, repris tel quel.** L'harmonisation, les rangs, les
moyennes par matière. Du calcul pur, avec ses épreuves — c'est le morceau qui
se reprend le plus directement, et celui qu'il ne faut surtout pas réécrire.

**Lot 3 — les deux appréciations du professeur.** Deux écrans, une même
disposition : ce que le professeur lit ne se modifie pas, ce qu'il écrit se
modifie.

*L'appréciation de bulletin* — une **liste de cartes**, une par élève. Chaque
carte porte ce qu'il faut pour juger : l'historique de ses notes de DS, sa
moyenne, son rang. Puis le champ où l'appréciation s'écrit. Une grille aurait
serré tout cela en colonnes illisibles ; une carte laisse la place aux
chiffres *et* au texte.

*L'appréciation de devoir* — une **grille**, cette fois : le nom, la note, le
rang dans le DS, et le champ. Il y a moins à lire par élève, et plus d'élèves
à parcourir d'affilée. Si les deux écrans peuvent partager la carte sans rien
perdre, ils la partageront — une seule disposition à tenir vaut mieux que deux
qui se ressemblent.

**Lot 4 — les grilles.** Les quatre barèmes de concours MP en données de
référence, les grilles que le centre se fabrique, et la grande vue : tous les
élèves, toutes les matières, un sélecteur de grille qui refait le classement
sous les yeux.

**Lot 5 — le bulletin.** Le gabarit, le rendu, le jeton, la journalisation de
la consultation.

**Lot 6 — le conseil.** Le carrousel, l'appréciation globale, la clôture, la
décision de passage et l'agrégation MP\*.

**Lot 7 — recette et clôture.**

## 7. Ce que le portage devra trancher techniquement

**Le rendu du document.** cpgesis avait choisi **Typst** plutôt qu'un
navigateur sans écran, et l'argument tient toujours : un bulletin est un
document paginé, un trimestre fait quatre cents rendus, et un système de
composition est un *langage* — c'est ce qui fait qu'un document de 1990 se
compile encore. Le même gabarit sert le SVG du carrousel et le PDF de
l'archive.

Deux réserves de cpgesis restent entières : Typst n'a **jamais été éprouvé sur
cette machine**, et il en est à une version `0.x` — donc à épingler comme le
sont Stalwart et Bulwark. L'installer demande un geste que l'agent ne fait pas
seul.

## 8. Tranché en cours de plan — les appréciations

« Dispensables telles qu'elles étaient implémentées » ne voulait pas dire
dispensables. Sadik, 20 sept. : **il y en a deux**, et cpgesis n'en portait
qu'une.

Ce qui était dispensable, c'est donc la **forme** de cpgesis : une seule
appréciation, par trimestre et par matière, dans une grille. Ce qui la
remplace est au § 2, règle 11, et au lot 3.

**L'appréciation globale du conseil ne fait pas partie du compte.** Ce n'est
pas un professeur qui l'écrit mais le conseil, en séance, et elle vit là où
cpgesis la mettait — avec la décision de passage, pas avec les appréciations.

Reste à dire, et c'est un point d'accès plus qu'un point de forme :
**l'élève lit-il l'appréciation de son DS ?** Le métier le suggère — des
conseils pédagogiques que personne ne lit ne servent à rien. Par défaut, elle
suivra donc la note : visible quand le devoir est publié, invisible avant.
Celle du bulletin, elle, ne se lit que sur le bulletin, que l'élève ne voit
pas.

## 9. Ce qui reste à trancher

**Le devoir et sa période.** Le plan lit votre décision ainsi : la scolarité
crée un devoir, y coche ses classes et dit quand — et c'est le devoir qui fait
naître la période de l'agenda, pas l'inverse. cpgesis allait dans l'autre
sens : on posait une période, un devoir s'y accrochait, et les classes étaient
celles de la période. Les deux marchent ; l'ordre retenu ici évite que les
classes soient écrites à deux endroits. **Une ligne suffit à me corriger.**

**Les quatre barèmes de concours.** cpgesis les a relevés sur les coefficients
d'**admissibilité** de la session 2026 — l'écrit seul, puisque c'est ce qu'un
conseil peut simuler — et a écarté une grille saisie à la main qui donnait à
CCINP un total de 31 là où le barème publié en donne 58. Ils sont à vérifier
une fois de plus avant d'être repris : une matière de trop dans une grille
**sort du classement tout élève qui ne l'a pas**, et déclasse une classe
entière en silence.

**Les deux classes d'ECS.** Ces grilles ne s'adressent pas à elles — la voie
commerciale a ses propres banques. cpgesis le disait à l'écran. Reprend-on ce
comportement, ou leur donne-t-on leurs grilles ?
