# 0.22 — Les colles

Les colles quittent la suite ordinaire (`0.06`). Elles se répartissent selon
**qui en a la charge** : l'organisation revient à la direction et au staff,
dans le SIS ; le déroulé d'une colle revient au professeur, dans le LMS ; les
évaluations vont en base, et la fiche de l'élève les lit.

L'exécution de chaque lot — fichiers, données, droits, vérifications — est
dans `lots.md`, écrit pour le modèle qui l'exécute.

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

## 2. Où chaque chose se trouve

| lieu | ce qu'on y trouve | qui écrit |
| --- | --- | --- |
| SIS › **Le temps** › *Colloscope* | le colloscope, son import, la fenêtre des colles | la direction (`superStaff`), le staff |
| **Réglages** du site › **SIS** › *Barèmes* | les **coefficients des matières** (l'ancien *Barèmes*, qui quitte *Scolarité*) ; la **grille des colles** | la direction |
| SIS › **Scolarité** › *Colles* | les moyennes de colle, calculées comme *Moyennes* | personne : il calcule |
| LMS › *Mes colles* | la semaine du colleur, les planches, l'évaluation, les rapports | le colleur |
| SIS › fiche de l'élève | **une grille des colles**, à côté de celle des DS | personne : elle lit |
| Calendrier | les colles datées, chez le colleur et chez l'élève | le SIS, comme l'emploi du temps |

Les **Réglages** du site (menu de l'utilisateur) ont un groupe **SIS**, comme
le courrier a le sien, en onglets par thème : *Le centre* (le fuseau),
*Absences* (le délai de justification), *Barèmes*. Ce qui se décide une fois
et ne bouge plus de l'année y vit.
La direction n'a aucun droit d'écriture dans le LMS, donc tout ce qu'elle
tient reste dans le SIS.

## 3. Le colloscope, dans *Le temps*

**Le colloscope est un calendrier d'un genre particulier : une table sans
dates.** Un bloc par classe. Chaque **ligne** porte une suite de groupes, une
colonne par semaine du cycle (`G1`, `G2`… dans l'ordre des colonnes), et
**deux ou trois créneaux** qui la partagent : un scientifique (maths ou
physique), un de langue (français, anglais, traduction et culture arabe),
parfois un de chimie. Un créneau : matière, colleur, jour, heure, salle.
Ce qui n'est pas encore fixé s'écrit `A DEF` et reste à fixer. C'est la forme
du colloscope du centre en 2026-2027.

**Le groupe de colle est une donnée de l'inscription**, comme le groupe de
TP : le staff le forme, pour rester homogène surtout en langue, et le pose
sur chaque élève (écran d'inscription, ou mise à jour par import). Le
colloscope désigne un groupe par son nom, dans sa classe.

**Il s'importe par le chemin commun** du SIS (0.13), depuis le classeur :
les feuilles actives, une carte par ligne, la correction en place, puis
l'enregistrement.
- **Les colleurs**, écrits en toutes lettres (`M. TAIBI`), se confirment une
  fois contre leur compte. L'association est retenue pour les imports
  suivants. **La civilité ne se garde nulle part**, ni en base ni à l'écran :
  un colleur s'affiche par son nom.
- **Les salles** restent du texte.

**La fenêtre des colles** est une date de début et une date de fin, posées
comme une période *Colloscope* de l'Agenda et attachées aux classes. Une
classe de deuxième année s'arrête donc plus tôt (mi-février en MP).

**Des colonnes aux dates, l'Agenda fait foi.** Les semaines de colle sont les
semaines de la fenêtre, **semaines de vacances de l'Agenda retirées**. La
première colonne va à la première semaine, et ainsi de suite ; après la
dernière colonne, on repart de la première. Des vacances ne remettent rien à
zéro. Quand le colloscope du staff et l'Agenda ne disent pas la même chose,
c'est l'Agenda qui l'emporte ; le staff corrige l'un ou l'autre.

**Un jour férié ne déplace rien.** La semaine compte ; la colle qui tombe ce
jour-là n'a pas lieu, et le staff la **rattrape**. C'est courant.

**Les colles datées se calculent**, elles ne s'écrivent pas. Changer les
vacances ou la fenêtre les déplace toutes d'un coup. **Un ré-import remplace
le colloscope** d'une classe et garde les rattrapages et les évaluations,
qui appartiennent à des élèves et à des dates.

**Un rattrapage est un événement *Colle* de l'Agenda**, posé par le staff :
une classe et **un ou plusieurs groupes de colle** de cette classe, une
matière, un colleur, un jour, une heure, une salle. Comme un DS, il se
prépare puis se **publie** : publié, il entre dans le flux des colles —
*Mes colles* du colleur et des élèves, leur Calendrier — et les élèves
concernés et le colleur sont prévenus. Le colleur le demande au staff, de
vive voix ou par la messagerie.

**Les colles datées vont au Calendrier** du colleur et de chaque élève,
comme l'emploi du temps, rattrapages compris.

## 4. La grille de notation, dans les *Réglages*

**La grille se fixe par décision administrative**, pour l'année : pour
chaque matière de colle, ses rubriques (« maîtrise du cours »,
« initiative »…) et le maximum de chacune. **La note d'une colle est la
somme des rubriques** : elle se calcule à partir des rubriques.

Les **coefficients des matières** (l'ancien *Barèmes*) la rejoignent dans
l'onglet *Barèmes*. C'est le catalogue des coefficients publiés, lui aussi une
donnée de l'année.

## 5. Le déroulé, dans le LMS

C'est le travail du professeur, de la planche au rapport.

1. **Ma semaine.** Le colleur voit ses colles datées, avec leurs groupes et
   leurs élèves.
2. **La planche.** Une colle est un oral que les élèves du groupe passent en
   même temps, dans la même salle, la parole en alternance : **chaque élève
   a sa planche**, son sujet. Le colleur choisit, **planche par planche**,
   comment il donne ses énoncés :
   - il **dépose un PDF ou une image** ;
   - il les **écrit comme dans un traitement de texte**, formules rendues
     sur place (l'éditeur du courrier, formules KaTeX actives) ;
   - il les **écrit en Markdown**, formules à la manière de LaTeX, dans un
     **éditeur de texte pur** (CodeMirror) qui garde son texte tel quel.

   Dans tous les cas, **Typst compose la planche** autour des énoncés, avec
   les données de la séance : élève, matière, colleur, créneau, salle,
   groupe. Le colleur ne voit jamais Typst. Il note aussi le programme de la
   semaine, celui de la colle, commun au groupe.

   **L'aperçu est la planche elle-même**, composée par Typst à côté de
   l'éditeur pendant qu'on écrit. Une formule que la conversion ne sait pas
   rendre se voit à la saisie, pas à l'impression. Passer de l'éditeur riche
   au Markdown se fait sans perte ; le sens inverse prévient avant de
   convertir.

   **Le Markdown reste du texte.** Le convertisseur sait exécuter du Typst
   glissé dans un commentaire ; cette porte est fermée, et une planche ne
   compose que ce que le colleur a écrit.
3. **L'évaluation.** Sur ordinateur ou téléphone, il passe d'une fiche
   d'élève à la suivante : une note par rubrique de la grille, ses
   observations, l'absence le cas échéant. L'évaluation s'enregistre en base.
4. **Le rapport.** **Typst compose le rapport** de chaque élève : la planche,
   les notes, les observations. Quand le colleur l'envoie, il part **de son
   adresse** `@mpstar.ma` vers l'adresse interne de l'élève.

**Typst intervient donc deux fois** : les planches d'énoncés, puis les
rapports. Le paquet du centre sert déjà les bulletins, et il a été rendu
général en 0.04 pour ce cas précis.

L'envoi prend le chemin de tous les courriers du SIS et du LMS : il part du
compte de qui agit, ici le colleur.

## 6. Les notes de colle, et le bulletin

**Les notes de colle n'entrent pas au bulletin.** Elles vivent dans leur
grille, sur la fiche de l'élève.

**Une moyenne de colles peut compter comme un DS.** C'est un usage courant :
l'écran *Colles* de *Scolarité* calcule les moyennes de colle comme
*Moyennes* le fait pour les DS. Le staff crée ensuite un devoir intitulé
« Colles », avec son coefficient, parmi les DS de la classe. Sa note est la
moyenne de colles de chaque élève.

## 7. Qui voit quoi

| qui | ce qu'il voit, ce qu'il fait |
| --- | --- |
| **le colleur** | ses colles et leurs élèves ; ses planches, ses évaluations, l'envoi de ses rapports |
| **l'élève** | ses colles à venir (qui, quand, où) ; ses rapports ; sa grille des colles sur sa fiche |
| **les professeurs de la classe** | les évaluations de colle de leurs élèves, au fil des semaines, sur leurs fiches |
| **la direction, le staff** | le colloscope, son import, ses exceptions ; la grille de notation ; toutes les évaluations, par les fiches |

**Le colleur voit uniquement les élèves qu'il interroge.** Aujourd'hui un
professeur voit un élève par ses classes. Un colleur extérieur n'en a
aucune, et un professeur qui colle dans une autre classe n'y enseigne pas.
Le colloscope devient un **troisième lien** entre une personne et des
élèves, à côté d'« enseigne » et d'« étudie » : **interroge**. Il porte sur
les élèves de ses groupes, et sur eux seuls.

**Les professeurs de la classe suivent leurs élèves** presque en temps
réel : chaque évaluation de colle apparaît sur la fiche dès qu'elle est
enregistrée. Le lien « enseigne » l'ouvre déjà. C'est la grille des colles
qui est nouvelle.

## 8. Ce qu'on laisse pour plus tard

- l'envoi aux familles : il suivra la remise des bulletins (0.04.1) ;
- la composition du colloscope et la formation des groupes par
  l'application : le staff les fait dans le tableur, comme aujourd'hui.

## 9. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — les paquets Typst | un paquet du catalogue entre par une commande, épinglé, vérifié ; `cmarker` et `mitex` recopiés |
| 2 — Réglages | le groupe SIS des Réglages ; l'onglet Barèmes : coefficients des matières, grille des colles |
| 3 — le colloscope | l'écran dans *Le temps* ; l'import d'un classeur réel, élèves et colleurs reconnus, groupes de colle en base |
| 4 — les dates | la période *Colloscope* ; les colles datées de chaque classe, vacances sautées ; le rattrapage, événement *Colle* de l'Agenda, publié par le staff, élèves prévenus ; le Calendrier |
| 5 — le lien « interroge » | le colleur voit ses élèves, et eux seuls — *absorbé par 0.14, lot 3 (0061) : le colleur anime les cohortes de sa série* |
| 6 — ma semaine et la planche | *Mes colles* dans le LMS, pour le colleur et pour l'élève ; la planche composée par Typst à partir d'un PDF, d'une image, de l'éditeur riche ou du Markdown ; l'aperçu Typst à la saisie |
| 7 — l'évaluation | le carrousel, les rubriques de la grille, l'absence, en base |
| 7.1 — l'évaluation tranchée (30 sept.) | les notes par quarts de point ; la clôture par le colleur, au plus tard 24 h après la fin du créneau ; l'absence, appel de la séance de colle dans *Absences* ; une matière sans grille ne s'évalue pas ; la note de colle posée par la direction à qui n'en a aucune |
| 7.2 — la modale d'AZprose (30 sept.) | l'élève en tête ; trois zones pliables — informations, énoncé composé par Typst, évaluation ; les rubriques en grille compacte, dans la modale et dans le rapport PDF |
| 7.3 — les planches du groupe (30 sept.) | un seul PDF à imprimer par colle : A4 paysage, une colonne par élève, deux par page ; chaque demi-feuille dit sa colle |
| 8 — le rapport | le rapport composé par Typst ; l'envoi depuis l'adresse du colleur |
| 9 — la fiche et les moyennes | la grille des colles à côté de celle des DS, lue par l'élève, ses professeurs, le staff ; l'écran *Colles* ; le devoir « Colles » parmi les DS |
| 10 — recette | un compte de chaque rôle, dont un colleur extérieur, sur téléphone et sur poste |

## 10. À trancher

Rien. Les six questions ont leur réponse (Sadik, 25 sept.).
