# 0.04 — journal

**Constat (ouverture, 20 sept.) — la logique de cpgesis est intacte et
documentée.** Relevé sur `/opt/cpge` : `packages/notation` (198 l. + 146
d'épreuves), `packages/grilles` (215 + 188) et son `concours.ts` (262 + 286),
`packages/acces/devoirs.ts` (723), `moyennes.ts` (268), `grilles.ts` (289),
`appreciations.ts` (231), plus les routes et six écrans. La spécification
normative est `prd/0.07-le-socle-du-sis/plan.md` § 10, datée des arbitrages de
Sadik des 12 et 14 sept. 2026.

**Constat — trois étages qui ne se recouvrent pas**, et le portage doit les
garder séparés : `notation` harmonise et moyenne (calcul pur, sans base) ;
`acces/moyennes` lit et borne (base, sans calcul inventé) ; `grilles` pondère
les matières entre elles (lentille, n'écrit rien).

**Contradiction — les matières.** cpgesis porte `matiere: text` sur devoirs,
appréciations et coefficients de grille ; azcpge a une table `matieres` avec
identifiant (migration 0006). Seule différence structurelle du portage ; elle
va dans le bon sens mais touche toutes les signatures reprises.

**Dépendance — le bulletin attend 0.03.1.** Les absences justifiées / non
justifiées sont une de ses colonnes.

**Contradiction — « les appréciations sont dispensables ».** Le code leur donne
deux rôles : l'appréciation du professeur dans sa matière (sixième colonne du
bulletin) et l'appréciation globale du conseil (saisie au carrousel, bas du
bulletin). Retirer les deux laisse un bulletin sans commentaire et un conseil
qui ne consigne rien. **Question posée à Sadik** (plan § 8) ; le lot 3 est
suspendu à la réponse.

**Réserve reprise de cpgesis — Typst n'a jamais été éprouvé sur cette
machine**, et il est en `0.x` : à épingler comme Stalwart et Bulwark, et son
installation demande un geste `root`.

**Chemin écarté — reprendre `packages/domain/src/notation.ts` de cpgesis.**
Son en-tête affirme qu'un coefficient « entre au bulletin » ; il a été écrit
d'après un artefact d'architecture, pas d'après le métier, et cpgesis l'avait
elle-même signalé comme contredit. Le coefficient appartient à la grille de
concours.

**Réponse (Sadik, 20 sept.) — les appréciations ne sont pas dispensables, il
y en a deux, et cpgesis n'en portait qu'une.** « Dispensable telle qu'elle
était implémentée » visait la **forme**, pas l'objet.

1. **Appréciation de bulletin** — par trimestre et par matière, écrite par le
   professeur de la matière sur la base des notes, **avant le conseil**. Écran
   dédié : **liste de cartes**, une par élève, portant l'historique des notes
   de DS, la moyenne et le rang (non modifiables) plus le champ de saisie.
2. **Appréciation de devoir** — DS par DS, moins formelle, portant des
   conseils pédagogiques destinés à l'élève. Écran en **grille** : nom, note,
   rang dans le DS (non modifiables) plus le champ. Sadik autorise la carte si
   elle simplifie.

**Invariant commun, et c'est le pendant de la règle 1** : dans les deux cas un
champ modifiable posé à côté de chiffres qui ne le sont pas. Le professeur ne
corrige pas une note — il adresse une réclamation.

**Conséquence sur le modèle** : deux objets distincts, pas une table à portée
variable. L'un est clé sur (trimestre, matière, élève), l'autre sur (devoir,
élève) ; lifecycles, audiences et écrans diffèrent.

**Point d'accès nouveau** : l'appréciation de DS est écrite *pour l'élève*.
Par défaut elle suivra la publication du devoir, comme la note. Celle du
bulletin reste invisible à l'élève, qui ne voit pas le bulletin.

**L'appréciation globale du conseil est hors de ce compte** : écrite par le
conseil en séance, elle vit avec la décision de passage.

**Décisions (Sadik, 20 sept.) — l'anonymat sort, le DS commun devient un
choix.**

1. **L'anonymat quitte l'application.** Saisie en clair ; l'anonymat se traite
   dehors. Sort du périmètre : table d'anonymat et distribution aveugle des
   copies.
2. **Conséquence sur la règle 1 — la règle tient, sa raison change.** cpgesis
   l'appuyait sur une impossibilité matérielle (« il ne *peut* pas saisir ») ;
   c'est désormais un partage des tâches du centre. Les écrans ne bougent pas :
   champ modifiable à côté de chiffres qui ne le sont pas, réclamation au lieu
   de correction.
3. **Le DS commun n'est pas pratiqué partout, ni l'anonymat.** Donc aucune
   logique en dur ne distingue un DS commun d'un DS de classe : la scolarité
   coche les classes à la création du devoir, et ce choix suffit.
4. **La collecte et l'harmonisation portent sur tous les élèves des classes
   cochées.** C'est la définition nette que la règle 4 attendait : « l'épreuve
   entière » = le devoir et ses classes.

**Contradiction ouverte (plan § 9) — le sens du lien devoir ↔ période.**
cpgesis : la période porte les classes, le devoir s'y accroche. Le plan
retient l'inverse — le devoir porte ses classes et fait naître sa période —
pour que les classes ne soient pas écrites à deux endroits. À confirmer.

**Décision (Sadik, 20 sept.) — le devoir naît dans l'agenda, et nulle part
ailleurs.** Ma proposition inverse (le devoir fait naître sa période) est
écartée. Deux raisons, la seconde étant la vraie :

1. l'agenda sait déjà cocher des classes cibles — rien à dupliquer ;
2. **ce qui compte n'est pas où vivent les classes mais ce qu'une correction
   laisserait derrière elle.** Un DS déplacé ou une classe décochée ne doit
   pas abandonner de lignes mortes en base.

**Deux temps, donc** (règle 11) : l'entrée du devoir naît avec l'événement
d'agenda ; les **notes** naissent quand la scolarité déroule la liste, par
intention. Une ligne de note naît à la première saisie, y compris « absent » —
ce qui distingue *pas encore corrigé* de *copie non rendue*, comme `appel_le`
distingue « tous présents » de « appel non fait ».

**Défaut latent à prévoir au lot 1** : tant qu'aucune note n'existe, le devoir
suit l'agenda ; dès la première, il doit cesser de le suivre aveuglément.
C'est le cas exact de `seances_origine` au 0.03 — une séance dont l'appel
était fait devait survivre au retrait de sa règle, et la contrainte qui
l'interdisait n'est apparue qu'à l'usage.

**Renumérotation** : les règles passent de douze à treize.

**Contradiction (Sadik, 20 sept.) — « le sort d'une entrée devoir quand
l'événement d'agenda est édité ou supprimé n'est pas clair dans le plan ».**
Juste : le plan écrivait « il cesse de le suivre aveuglément », ce qui nomme
le problème sans le trancher. Matrice posée au § 8.

**Règle retenue : ce qui est noté ne se déprogramme plus.** Sans note, le
devoir suit l'agenda en tout ; avec notes — classe retirée, nature changée,
événement supprimé — **refus nommé, avec le nombre de notes en jeu**.

**Chemin écarté — détacher, comme 0.03 le fait des séances.** Un devoir sans
événement n'a plus de date, donc plus de trimestre, donc plus de bulletin où
aller. Le détachement laisserait un objet à moitié. Repli possible si le refus
gêne à l'usage.

**Deux cas restent permis, et ils demandent un avertissement, pas un refus :**

- *classe ajoutée* — l'épreuve grandit, donc les extrêmes bougent, donc **les
  notes sur 20 de tous les élèves changent** (règle 4). Comportement voulu ;
  l'écran doit le dire avant.
- *DS déplacé* — peut le faire changer de trimestre (règle 7), donc de
  bulletin. Licite, **sauf si le conseil du trimestre quitté est clos** :
  refus, au titre de la règle 10.

**Les refus vivent en base, pas seulement à l'écran** — leçon de 0.03 :
`seances_origine` n'a montré son défaut qu'à l'usage, sur une règle dont
l'appel avait déjà été fait.

**Décisions (Sadik, 20 sept.) — grilles, moyenne générale, conseil.**

1. **La référence des coefficients, ce sont les grilles publiées par les
   écoles** ; une grille *custom* existe déjà chez cpgesis (table `grilles`,
   `issueDe` portant la provenance du concours dupliqué).
2. **Les deux écarts d'une grille adoptée ne se traitent pas pareil** :
   matière notée mais hors grille → **ignorée** (ni numérateur ni
   dénominateur) ; matière exigée par la grille mais non notée → **refus
   bruyant**. Durcissement par rapport à cpgesis, qui rendait `null` + le nom
   de la matière manquante ; Sadik veut que ça se voie.
3. **La moyenne générale entre au bulletin si le centre le veut** —
   renversement de la règle posée le 12 sept. Motif : le bulletin est un
   document officiel servant d'appui juridique à l'attribution de privilèges
   selon la performance. Devient un **réglage du centre** (comme le délai de
   justification) ; défaut : absente. **Question ouverte au plan § 9** : avec
   quels coefficients ?
4. **Le conseil naît dans l'agenda**, même patron que le devoir : la sélection
   des classes y décide du périmètre — classe par classe, ou toute une
   filière/niveau selon les traditions. Aucune logique en dur.
5. **Le rang du bulletin se calcule sur les classes du conseil**, jamais
   repris du rang d'un devoir. Deux nombres différents, deux périmètres.
6. **Préparation et réactivité ne s'opposent pas** : préparer un conseil, ce
   n'est pas figer ses chiffres — c'est réunir ce qui manque et charger tous
   les bulletins d'un coup. Corriger une note met à jour tous les bulletins
   concernés, parce qu'elle déplace des rangs. La règle 3 (rien de calculé
   n'est stocké) rend la réactivité gratuite.

**Consigne de rédaction, notée telle quelle** : l'explication MP\* — classe
d'élite, injustice d'une mise à l'échelle commune — est *« une explication des
choix, elle n'est pas à porter dans le code »*. Elle vit donc ici et au plan.
Le code ne dira que : le périmètre du rang est la sélection du conseil.

**Virage (Sadik, 20 sept.) — cpgesis n'est plus le point d'ancrage.** « Il n'y
a plus grand chose à emprunter, et cela risque même de corrompre la logique à
mettre en place. »

**Conséquence sur le plan : réécrit à zéro.** Il ne cite plus aucune source
antérieure, ne compare plus, ne raconte plus d'où il vient. Un chantier qui
s'ouvre n'a pas d'histoire à porter — la porter dans le plan détournerait de
ce qu'il y a à faire. Seize règles, énoncées pour elles-mêmes.

**À qui reprend ce chantier : ne pas retourner lire cpgesis.** Les entrées
antérieures de ce journal la citent parce qu'elle a servi à établir les
règles ; elles n'en font pas une référence. Le plan fait foi. `/opt/cpge` ne
se consulte plus.

**Nouvelle contrainte, et elle change la définition de « livré ».** La logique
vit dans l'interface autant que dans le code. Un écran qui affiche juste mais
ne refuse rien, n'avertit de rien et n'affiche pas deux états que le métier
distingue est une vitrine. Quatre critères au plan § 1 ; chaque lot s'y mesure.

**Renumérotation** : quinze règles annoncées en cours de route, seize au plan
réécrit — la matrice « ce qui est noté ne se déprogramme plus » y devient une
règle à part entière (10).

**Décisions (Sadik, 20 sept.) — la grille, le conseil, le bulletin.**

1. **Une grille est identifiée par école × filière** : `CCMP-MP`, `CCMP-MPI`,
   `CCMP-PC`, `CCMP-PSI`. Les mêmes concours n'ont pas les mêmes épreuves
   selon la voie.
2. **Coefficient d'une matière = somme des coefficients de ses épreuves.**
   En MP, deux épreuves de mathématiques → le coefficient de *Mathématiques*
   est leur somme.
3. **Les matières du centre ne se subdivisent pas.** Pas d'algèbre / analyse :
   le thème suit la période et vit dans son intitulé, pas dans le modèle.
4. **Le conseil adopte des coefficients, pas une grille.** Il part d'une
   grille, l'ajuste localement, et ce sont **les nombres** qui restent
   attachés à lui. La grille d'origine ne bouge pas ; un conseil tenu ne
   change plus quand le catalogue change. C'est ce qui rend une moyenne
   générale stable et explicable.
5. **L'écran du conseil ne propose que les grilles de la filière des classes
   visées.** Même patron que le reste : la sélection suffit, aucun cas
   particulier écrit.
6. **Deux moments, deux natures** : le conseil se tient sur du **rendu HTML
   vivant** (recalculé à la correction d'une note) ; les **bulletins se
   produisent par intention de la direction**, sur des données figées. Le
   document est une archive, pas une vue — la règle 3 n'est pas contredite.

**Deux questions du plan se referment d'elles-mêmes** : les coefficients d'une
moyenne générale (ce sont ceux adoptés par le conseil) et le sort des classes
de voie commerciale (le filtre par filière ne leur propose rien, sans cas
particulier).

**Renumérotation** : seize règles → dix-sept. La nouvelle (15) sépare la
séance vivante du document produit. Lots 6 et 7 échangés : le conseil précède
le bulletin, dont il est la conclusion et non le support.

**Refonte (Sadik, 20 sept.) — les grilles sortent du chemin de décision.**
« On refactorise pour ne pas subir toute cette complexité : les grilles ne
jouent plus aucun rôle de décision et n'apparaissent même plus au premier plan
dans l'écran du conseil. »

Forme retenue : une entrée *Grille* dans l'en-tête ouvre le catalogue (les
concours, plus une entrée sur mesure) ; le jeu chargé **se déroule dans la
page et devient éditable** ; la **clôture par intention, définitive**,
verrouille les valeurs et fait apparaître *Générer les bulletins*.

**Conséquence : une grille n'est plus qu'un raccourci de saisie.** Elle ne
s'adopte pas, ne s'attache à rien. Les coefficients sont des nombres du
conseil dès le chargement.

**Deux questions de transcription se referment :**

1. **Épreuve mêlant deux matières** — c'est *la composition du bulletin* qui
   décide. Entrée Chimie présente → la chimie pèse à part ; absente → elle est
   fusionnée à la physique (pratique courante) et son coefficient s'y ajoute.
   Aucune table de correspondance à tenir.
2. **Épreuve au choix (informatique / SI)** — en MP, deux branches : option SI
   par défaut, option Info choisie après le premier trimestre de première
   année, les optionnaires ne suivant plus la SI. Certains concours ont une
   informatique *commune* (tout le monde) et une *de spécialité* (à la place
   de la SI) ; d'autres n'ont pas d'informatique commune, évaluée dans les
   maths, la physique et la SI. **Le coefficient de la spécialité vaut celui
   de la SI** — sinon le concours ne serait pas équitable entre branches —
   donc il s'ignore. Seul celui de l'épreuve commune se distingue.

**Renumérotation** : dix-sept règles → dix-neuf. La transcription (13) et les
deux écarts (14) deviennent des règles propres ; l'écran du conseil (16) porte
désormais la clôture définitive ; le bulletin-document reste seul en 17.

**Questions ouvertes restantes** (plan § 7) : par quelles filières remplir le
catalogue, et **ce que la clôture emporte exactement** — verrouille-t-elle
aussi l'appréciation globale et la décision de passage, ou seulement les
chiffres ?

**Décision (Sadik, 20 sept.) — le catalogue se limite aux filières du
centre : MP et ECS.** Rien d'autre. Un barème relevé pour une voie qu'on
n'ouvre pas est une occasion d'erreur sans contrepartie ; les premières années
ne présentent pas de concours.

**L'édition du catalogue viendra dans Paramètres**, à la charge du
`superStaff`, et sort du périmètre de 0.04. L'entrée sur mesure d'un conseil
couvre l'intervalle.

**Une question du plan se referme.** Il n'en reste qu'une (§ 7) : ce que la
clôture emporte — les coefficients seuls, ou aussi l'appréciation globale et
la décision de passage.

**Décisions (Sadik, 20 sept.) — la clôture est un acte collectif.**

1. **Clôturer ferme toute édition**, pas seulement les chiffres :
   coefficients, appréciation globale, décision de passage. Fondement légal —
   un bulletin se décide en conseil de classe, jamais par décision
   personnelle.
2. **Tous les professeurs des classes visées valident la clôture**, chacun
   depuis son compte, **depuis leur téléphone**. Validations nominatives et
   datées : c'est ce qui donne sa valeur au document.
3. **Trois états** et non deux : *en délibération*, *en attente des
   validations*, *clos*.
4. **Rouvrir suit le chemin inverse** et se valide comme la clôture ; refermer
   ensuite **redéclenche la procédure entière**.
5. **La distribution des bulletins** sort du chantier : sous-chantier
   **0.04.1**, dossier ouvert avec l'intention.

**Conséquence sur les lots** : la clôture collective devient le **lot 7**, à
part — ce n'est pas un bouton de plus sur l'écran du conseil mais une
procédure à plusieurs, sur un écran conçu pour un téléphone, et elle porte la
valeur légale de tout ce qui suit. Neuf lots au total.

**Question fermée** : ce que la clôture emporte — tout.

**Questions ouvertes (plan § 7), et la première est bloquante à terme :**

- **un professeur qui ne valide pas** bloque un conseil, donc les bulletins de
  plusieurs classes. « La direction valide à sa place » viderait la règle 17
  de son sens. Pistes : un délai au-delà duquel le conseil se clôt avec le
  compte des validations manquantes **inscrit dans la trace**, ou une
  suppléance nominative décidée à l'avance. Ce qui manque doit rester visible
  sur le document.
- **qui est « professeur du conseil »** — l'affectation fait foi, mais pour un
  professeur arrivé en cours d'année ou une matière passée d'une personne à
  une autre : celui qui enseigne aujourd'hui, ou celui qui a enseigné pendant
  le trimestre ?

**Renumérotation** : dix-neuf règles → vingt et une.

**Décisions (Sadik, 20 sept.) — le professeur du conseil, et le remplaçant.**

1. **Le professeur du conseil est celui qui a couramment la charge** de la
   classe pour sa matière — celui qui enseigne aujourd'hui, pas celui qui
   enseignait en octobre. « C'est lui qui est immédiatement disponible. » Un
   départ en cours d'année ne laisse donc aucune validation en suspens.
   *Question du plan § 7 fermée.*
2. **Un remplaçant gagne la consultation des notes antérieures à son arrivée,
   mais elle se donne** : intention du `superStaff`, au moment où il pose
   l'affectation, par une **clause sur l'écran d'inscription**.
3. **Hors logique applicative**, noté tel quel : le remplaçant endosse la
   responsabilité de ce qu'il signe, s'accorde avec le sortant si besoin, et
   peut exiger la révision de copies avant le conseil. Ne pas modéliser.

**Contradiction structurelle relevée (plan § 7)** — « avant son arrivée » n'a
de sens que si l'affectation porte une **date de prise de charge**. Or
`affectations_un_professeur` est unique sur (classe, matière, année) :
poser un remplaçant **efface** son prédécesseur, et la frontière disparaît
avec lui. Deux points à régler au lot 2 : dater la prise de charge, et clore
une affectation plutôt que la supprimer.

**Renumérotation** : vingt et une règles → vingt-deux.

**Décision (Sadik, 20 sept.) — le transfert d'une classe est un défaut
d'inscription à corriger.** « La logique app est imposée par la logique métier
qui est elle transparente. » Un arrivant reçoit son inscription et la classe
lui est **transférée** : retirée au sortant, donnée au nouveau. Idem pour un
professeur déjà inscrit qui prend une classe de plus.

**Conséquence non dite — le transfert doit être UN geste.** L'index
`affectations_un_professeur` (classe × matière × année) refuse de donner la
classe au nouveau tant que l'ancien l'a : l'ordre naturel échoue, et le faire
en deux temps laisse un instant une classe sans professeur. Devient le **lot
2**, en amont du reste.

**Correction d'une prémisse de Sadik, et elle compte.** « Les droits d'accès
sont dans le rbac et le rbac dit quel prof peut accéder à quelle classe » —
non. `rbac_ecrans` ne connaît que (rôle × écran × action). C'est
`lib/sis/portee.ts` qui traduit les **affectations** en classes visibles. La
conclusion est juste — l'accès suit le transfert tout seul — mais par la
portée, pas par le RBAC. Mettre les classes dans le RBAC obligerait à le
reprendre à chaque rentrée (décision déjà prise au 0.02).

**Conséquence sur la règle 21 : l'accès automatique la viderait.** Puisque la
portée donne au nouveau venu toute sa classe, il verrait d'office les notes
d'avant son arrivée — ce que la règle interdit. D'où la **date de prise de
charge** sur l'affectation : sans elle la clause n'a pas de frontière à
ouvrir, puisque tout serait déjà ouvert. Une seule date suffit : garder
l'affectation du sortant est inutile, la trace de son retrait en dit assez.
*Question du plan § 7 fermée par là.*

**Renumérotation** : vingt-deux règles → vingt-trois ; neuf lots → dix.

**Décision (Sadik, 20 sept.) — la clôture se prononce à un seuil pondéré.**
Remplace l'unanimité, qui laissait un absent bloquer plusieurs classes.

- **Une voix pèse le coefficient de la matière de celui qui la donne**, pris
  dans l'en-tête du conseil (donc les coefficients chargés puis édités,
  règle 12).
- **Seuil ordinaire : deux tiers** (66 %) du poids appelé.
- **Le superStaff qui supervise la première tenue a un poids nul** : il
  préside, il ne vote pas.
- **Mesure d'exception** (litige, révision), déclenchée par un superStaff :
  **sa voix vaut 50 %**, **seuil 90 %**, et la charge de réunir le reste lui
  incombe. Plus exigeant que la voie ordinaire, délibérément.
- La réouverture (règle 19) passe par cette mesure.
- **Le poids atteint est inscrit** : un bulletin clos à 71 % ne se lit pas
  comme un bulletin clos à 100 %.

**Conséquence relevée, non dite — une matière sans coefficient pèserait
zéro.** Les coefficients servent désormais à deux choses : pondérer les
moyennes et pondérer les voix. Une grille de concours n'adresse pas tout ce
que le centre enseigne (règle 14) : philosophie, langues peuvent valoir 0 et
donc ne jamais contribuer au seuil. Trois sorties au plan § 7 ; préférence
exprimée pour un **plancher à 1**.

**Décision (Sadik, 20 sept.) — la réorientation de la portée entre dans ce
prd.** « Inclus tes suggestions dans les prd correspondants […] tout se fait
dans le prd courant. » Devient la **règle 21** et le **lot 2**.

Forme retenue : un tableau **(nature de lien × écran × action)**, jumeau du
RBAC (rôle × écran × action). Une dizaine de lignes, stables à la rentrée —
ce sont les natures de lien qui s'y déclarent, jamais les classes. L'affectation
reste la source unique de « qui enseigne où » ; ce qu'on ajoute est la phrase
manquante : *ce qu'un tel lien donne le droit de voir*.

**Chemin écarté — mettre les classes dans `rbac_ecrans`**, comme Sadik le
suggérait. Deux raisons : cela dupliquerait l'affectation (deux sources pour
« qui enseigne MP1-Maths », qui divergeraient), et le tableau serait à
reprendre chaque septembre, une classe nouvelle restant invisible sans ses
lignes.

**Défaut de méthode reconnu** : quand Sadik a posé « affecter les classes par
inscription », c'était une condition métier qui faisait de l'affectation une
clé d'accès. Le modèle aurait dû le remonter et proposer de la nommer ; il a
traité « les droits suivent » comme une bonne nouvelle au lieu d'une exigence
à concevoir.

**Réserve** : cette règle ajoute un **troisième plan de droits** aux deux de
`FOUNDATIONS.md` (décision 7). Le porter dans les fondations est un arbitrage
à part — le chantier éprouve la forme d'abord.

**Renumérotation** : vingt-trois règles → vingt-cinq.

**Recadrage (Sadik, 20 sept.) — c'est la liste de l'en-tête qui juge, pas un
barème.** « Éditer » la liste finale inclut **l'ajout de matières**, pas
seulement la correction de nombres. Un barème de concours n'a aucune raison de
couvrir tout ce que le centre enseigne ; la liste du conseil, si.

**La question du plan § 7 tombe.** « Une matière que les coefficients
ignorent pèserait zéro dans le vote » n'existe pas : le conseil ajoute la
ligne. Ce qui restait d'un cadrage faux — raisonner en *grille de concours*
là où l'objet est *la liste du conseil*.

**Conséquence sur la règle 14, dont la justification change** : une matière
absente de la liste l'est **par décision du conseil**, pas par un manque du
barème. Le comportement ne bouge pas (absente → hors calcul), sa raison si.

**Exigence nouvelle sur l'éditeur (lot 6)** : il doit savoir **ajouter une
matière** autant que corriger un nombre. Sans cela tout le dispositif tombe —
c'est la capacité qui rend la liste auto-suffisante.

**Note de vocabulaire** : les exemples de langues et de matières hors barème
sont illustratifs ; aucun nom de matière n'entre dans la logique.

**Correction (Sadik, 20 sept.) — l'arithmétique de la mesure d'exception.**
Les poids des professeurs **ne bougent pas** et la somme des coefficients non
plus : la voix du superStaff **ajoute 50 points** au cumul, le seuil monte à
90. Les professeurs n'ont donc à fournir que **40 %** du poids, non 80 comme
je l'avais lu.

**Ma justification était donc fausse et est retirée.** J'avais écrit que la
mesure d'exception « coûte plus cher que la voie ordinaire ». Elle coûte
*moins* en soutien professoral — 40 % au lieu de 66 % — et davantage en
responsabilité : la direction met son nom pour 50 points. Formulation
retenue : **ce n'est pas plus de monde qu'il faut, c'est un responsable.** Et
elle ne peut rien emporter seule, 50 ne faisant pas 90.

**Trois renvois faux corrigés**, restes des renumérotations successives : le
lot 2 citait les règles 20-21 au lieu de 22-23 ; la règle 20 promettait encore
« toutes les validations réunies » ; le § 3 renvoyait à la règle 15 pour la
vue vivante (c'est la 16). Le § 4 disait la portée réglée alors que la règle
21 la reprend — corrigé aussi, et la redite entre les règles 21 et 22 est
supprimée.

**Précision (Sadik, 20 sept.) — le poids va à la matière, pas à la
personne.** Un professeur qui cumule des charges vote **une fois, du cumul**
de ce qu'il porte : deux classes de la même matière, ou deux matières. Il ne
vote pas plusieurs fois ; c'est la matière qui pèse, et il en porte
plusieurs.

**Conséquence écrite** : le *poids appelé* est la somme des charges du
conseil — le coefficient d'une matière compté une fois par classe où elle
s'enseigne —, et les deux seuils s'entendent en pourcentage de cette somme.

**Le plan n'a plus de question ouverte.** Le § 7 devient « ce qui se décidera
en exécution » : le relevé des barèmes (lot 6) et le choix de l'outil de
composition du document (lot 9), qui n'a jamais été éprouvé sur cette machine
et dont l'installation demande un geste `root`.

## 20 sept. 2026 — le tableau des liens, tel qu'il s'est posé (lot 2)

**Décision — le second axe est l'étendue, pas un second `acces`.** La règle 21
demande le jumeau de `rbac_ecrans` : *quel lien, quel écran, quelle action*.
Restait à dire ce que porte la colonne de droite. Lui donner `acces`
(`lecture`/`ecriture`) aurait recopié ce que `rbac_ecrans` dit déjà, et il
aurait fallu, le jour où les deux divergent, décider laquelle ment. La colonne
porte donc **`etendue`** — `classe` ou `soi` : les deux tables se rencontrent,
l'une dit ce qu'on peut faire, l'autre sur qui.

**Contradiction — la portée était d'un seul bloc, comme la règle l'annonçait.**
La route des absences déduisait l'étendue du rôle : « ni justifier ni appeler,
donc c'est un élève, donc les siennes ». Cela tenait, et cela se serait trompé
sur un professeur dont l'enfant étudie dans une classe voisine — il aurait vu
les absences de toute la classe de son enfant. `Portee` porte maintenant la
**nature du lien classe par classe**, et l'étendue se calcule par classe, pas
par personne. C'est exactement le défaut que la règle 21 nommait ; il existait.

**Chemin écarté — refondre `Portee` en une liste de classes portant leur
lien.** C'eût été plus net, mais `Portee.classes` est lu par cinq routes et
trois épreuves ; la forme y aurait changé partout pour un lot qui n'en avait
pas besoin. `liens` est donc posé **à côté** de `classes`, et les deux se
lisent ensemble par `etendueSurLaClasse`.

**Contradiction — la base du SIS ne publie aucun port.** `scripts/migrer-sis.
mjs` ne peut donc pas la joindre par `127.0.0.1`, et rien dans le dépôt ne
disait par où passer. Elle se joint par l'IP du conteneur sur son réseau
(`sis_default`), ce qui laisse au script officiel sa sauvegarde et sa tenue de
`_migrations` — plutôt qu'un `psql` à la main qui les contourne toutes deux.

## 20 sept. 2026 — la date, la clause et le transfert (lot 2, suite)

**Décision — la décision du transfert est pure, la route l'exécute.**
`preparerLeMouvement` dit ce qu'il y aura à retirer, à qui, et avec quelle
date ; la route l'écrit en une transaction. C'est l'habitude du SIS
(`calendrier.ts`, `absences.ts`, `horloge.ts`) et c'est ce qui permet
d'éprouver la règle 22 sans base — l'index unique qu'elle contourne ne se
simule pas facilement.

**Décision — trois cas pour la date de prise de charge, aucune inventée.** La
direction l'a dite : on la prend. Sinon celle qu'on avait déjà sur cette
paire, car réécrire l'année entière ne doit pas rajeunir une prise de charge
et effacer la frontière d'un remplacement passé. Sinon **aujourd'hui** si
c'est une reprise, la **rentrée** si la paire était libre : une paire libre
n'a pas de passé à border.

**Contradiction — le corps groupait par matière, la base range par paire.**
`{matiereId, classeIds[]}` ne pouvait pas porter une date ni une clause, qui
vivent sur la paire : un professeur prend MP1 à la rentrée et MP2 en janvier,
et la frontière n'est pas la même. Le corps est donc plat, comme la table ; le
groupement par matière ne subsiste qu'à l'écran, parce que c'est ainsi qu'un
professeur nomme sa charge.

**Contradiction — la fiche tirait l'année de la personne éditée.** La liste
des détenteurs aurait été vide précisément pour un professeur qui arrive,
c'est-à-dire dans le seul cas où le transfert a lieu. L'année vient des
classes.

**Chemin écarté — annoncer les reprises après coup.** La réponse les nomme, et
il eût été plus simple de les afficher au retour. Mais le § 1 dit que l'effet
large **s'annonce** : après l'écriture, ce n'est plus une annonce, c'est un
compte rendu. L'écran montre donc le détenteur à côté de chaque classe avant
qu'on la coche, et demande confirmation en les nommant avant d'envoyer.

**Chemin écarté — poser la clause partout.** `enseigne_anterieur` n'ouvre que
`notes`. On aurait pu lui donner l'agenda ou l'appel « tant qu'on y est » : ce
qui se donne sans qu'on le demande est exactement le défaut que la règle 21
reproche à l'ancien mécanisme.

**Recette (lot 2, en ligne)** — Anglais/MPSI4 transférée de Hicham OUALI à
Souad BOUCHENTOUF par la route réelle, puis rendue. Vérifié : le retrait et la
remise sortent d'un seul appel ; la reprise est nommée avec son sortant dans
la réponse ; la nouvelle charge date d'aujourd'hui (20 sept.) et porte la
clause ; **les trois autres charges de Souad gardent le 1er septembre** — la
réécriture de l'année ne les a pas rajeunies ; deux traces nominatives, une
sur chaque professeur. Les deux refus (`depuis_hors_annee`,
`depuis_invalide`) rendent 400 **sans rien modifier**, ce qui comptait : la
charge utile ne portait qu'une affectation et aurait effacé les trois autres.
Après remise en place : 69 affectations, aucune hors rentrée, aucune clause
ouverte — l'état d'avant, à l'identique.

**Contradiction — la dérivation des liens n'était éprouvée par rien.** Elle
vivait dans `porteeDeLaPersonne`, liée à la base, donc hors de portée des
épreuves. Extraite en `liensDesCharges`, pure. Le cas qu'elle cachait : un
professeur qui enseigne **deux matières dans la même classe** y tient deux
affectations, et c'est la plus ancienne prise de charge qui vaut — sans quoi
la seconde matière, prise en janvier, aurait refermé une frontière déjà
ouverte.

## 20 sept. 2026 — le devoir, et ce qui ne peut plus le défaire (lot 1)

**Décision — la table des notes naît avec le lot 1, pas avec le lot 3.** Le
lot 3 porte la saisie ; mais la règle 10 **compte** les notes pour refuser, et
un compte sur une table qui n'existe pas ne refuse rien. La table est donc
posée ici, vide, et le lot 3 la remplira. C'est la condition pour que la
matrice soit « tenue en base et pas seulement à l'écran ».

**Décision — la clé étrangère du devoir vers sa période n'est pas en
cascade.** C'était le réflexe, et il aurait supprimé en silence exactement ce
que la règle 10 refuse de supprimer. Le retrait se fait donc à la main dans la
route, après le verdict, pour qu'il se voie.

**Décision — l'écran s'appelle « Devoirs », son droit s'appelle `notes`.** Ce
que le centre programme est un devoir ; ce qu'on protège, ce sont les notes,
et c'est ce nom-là que porte la clause du remplaçant (règle 23). `EcranSis`
gagne donc un champ `droit`, qui vaut l'identifiant par défaut.

**Décision — le barème n'a pas de valeur par défaut, le coefficient en a
une.** Un DS pèse une fois sauf avis contraire, et c'est le cas courant. Mais
« sur combien » ne se devine pas : supposer 20 rangerait un jour une copie
sur 40 à la moitié de ce qu'elle vaut, sans que rien ne le signale.

**Contradiction — `anneeScolaire` était enfermée dans la route des absences.**
La route des devoirs en avait besoin. Deux copies auraient divergé au premier
centre dont l'année ne commence pas en septembre ; elle est passée dans
`lib/sis/horloge.ts`, avec la raison pour laquelle elle **ne prend pas de
fuseau** — elle travaille sur un jour déjà arrêté.

**Chemin écarté — une route POST sur `/api/sis/devoirs`.** Elle aurait été
commode pour éprouver le lot sans passer par l'agenda. Mais une seconde porte
d'entrée ferait deux sources pour les mêmes classes, et la règle 6 existe
précisément pour qu'elles ne puissent pas diverger. L'écran des devoirs lit,
il ne crée pas.

**Ce que la matrice ne tient pas encore** : « sauf s'il quitte un trimestre
déjà clos », au déplacement d'un devoir noté. La clôture est le lot 8. Le
verdict rend `deplace` pour que ce lot n'ait qu'une condition à poser.

**Contradiction — 49 devoirs existaient déjà dans l'agenda.** Le plan suppose
qu'un devoir naît avec sa face métier (règle 6). Or l'agenda porte déjà 49
périodes de nature `devoir`, intégrées, avec leurs classes — et **sans**
matière, barème ni coefficient, puisque ces colonnes viennent d'être créées.
Elles n'ont donc pas d'entrée et n'apparaissent pas dans l'écran Devoirs.

Rien n'est cassé : corriger l'une d'elles dans l'agenda exige désormais sa
face métier (400 `matiere_manquante`), donc elle se complète au premier
passage. Mais 49 passages manuels, et 49 DS invisibles en attendant.

**Chemin écarté — déduire la matière du libellé** (« DS Maths — MPSI »). Elle
s'y lit, et c'est justement l'interdit : une chaîne d'affichage n'est pas une
donnée. Le barème et le coefficient resteraient inventés de toute façon.

**Question à Sadik** : les compléter une par une dans l'agenda, ou un geste de
reprise en un passage (choisir matière/barème/coefficient pour un lot de DS
qui partagent leur libellé) ? Le second est un lot en soi.

## 20 sept. 2026 — le barème, et la reprise de la matière

**Correction de ma part (Sadik, 20 sept.)** — j'avais lu « le barème est hors
périmètre » comme « la colonne disparaît ». Faux : c'est le **détail** du
barème (le découpage par exercice) qui est hors périmètre. Le total se garde.
Migration `0025` détruite et refaite sous son vrai nom avant tout commit ;
elle n'avait aucune ligne à porter.

**Décision — le barème n'est pas connu à la création.** Un DS se programme des
semaines à l'avance ; sur combien la copie sera notée se décide avec le sujet.
La colonne est donc nullable, absente du formulaire d'agenda, et se saisira
avec les notes (lot 3), à côté des extrêmes sur 20.

**Décision — le barème n'entre dans aucun calcul.** Il est purement
informatif. L'harmonisation n'a besoin que des extrêmes **effectifs** de
l'épreuve, prélevés dans la table des notes. S'appuyer sur le barème
donnerait une échelle qu'aucune copie n'atteint forcément. À tenir au lot 4.

**Contradiction — la matière des 49 DS n'était que dans l'intitulé.** Le
tableau source (`poser-le-planning.mjs`) la porte semaine par semaine ; le
script d'origine ne l'a mise que dans `libelle`. Réparé par
`scripts/reprendre-la-matiere-des-devoirs.mjs`, qui relit le **tableau** et
apparie sur (date, classes) — jamais sur le libellé, sinon on ferait du
balisage la source, ce qu'on répare.

**Décision — la table du planning sort dans `scripts/planning-du-centre.mjs`.**
Deux scripts la lisent ; deux copies auraient divergé, et l'une se serait mise
à poser des DS de la mauvaise matière sans que rien ne le signale.

**Réponse de Sadik — SI-Info.** Le planning écrit « SI-Info » là où le centre
fait alterner SI et Informatique : **alternance en commençant par la SI**.
Comptée **par planning**, MPSI et MP ayant chacun leur suite. Résultat : MPSI
SI / Info / SI / Info, MP SI / Info.

**Question à Sadik — « DS Langues ».** Trois DS (MPSI 2027-02-13 et
2027-05-29, MP 2027-02-13) portent « Langues », qui n'est pas une matière du
centre — il y a Anglais et Culture arabe et traduction. Laissés sans entrée
plutôt qu'attribués au hasard. 46 devoirs sur 49 ont leur matière.

## 20 sept. 2026 — la publication devient un acte (règle 6 amendée)

**Arbitrage Sadik** — la publication dans Devoirs ne se fait plus à la
création de l'événement. Motif : une programmation non conforme **bloquait**
l'agenda, on ne pouvait plus poser un DS sans lui trouver séance tenante une
matière. Séparés, l'agenda accepte l'incomplet et la publication refuse
bruyamment. Règle 6 du plan amendée en conséquence.

**Décision — la face métier quitte la fenêtre d'édition pour l'acte.** Un
événement est une durée et des classes ; matière et coefficient sont ce qui en
fait un devoir, donc ils appartiennent au geste qui le publie. Les laisser
dans l'édition les aurait posés là où rien ne les enregistrait, puisque
`periodes` ne porte pas de matière.

**Décision — `PUT /api/sis/periodes/[id]/devoir`, pas `POST /api/sis/devoirs`.**
Le bouton est sur la carte de l'événement : la route vit donc sous la période,
comme l'intégration. Une route sous `devoirs` aurait été la seconde porte
d'entrée que la règle 6 interdit.

**Quatre conformités, vérifiées à la publication et nommées** :
`nature_non_devoir`, `sans_classe`, `hors_annee_scolaire`,
`matiere_manquante`/`matiere_inconnue`. Éprouvées en ligne le 20 sept., avec
le chemin nominal (publier, republier sans redire la matière, dépublier).

**Ce qui reste automatique** : la correction d'une période qui **cesse**
d'être un devoir retire son entrée (`accorderLaNature`). Elle ne la crée
jamais. Une entrée qui parlerait d'un atelier serait pire qu'absente.

## 20 sept. 2026 — trois corrections de Sadik, et ce qu'elles apprennent

**Correction — la matière reste dans l'Agenda ; seul le coefficient en sort.**
J'avais retiré les deux, au motif qu'un enregistrement non conforme bloquait
la création. Sadik : « Ce n'est pas parce qu'un enregistrement pose problème
qu'on résilie la règle » — et l'intention dans la publication avait déjà réglé
le blocage. La matière **est** connue dès la programmation : le planning la
donne semaine par semaine. Elle vit donc sur `periodes.matiere_id`
(migration 0026), ce qui répare du même coup la faute d'origine — elle n'était
allée dans le libellé que faute de colonne.

**Décision — une seule source pour la matière.** Elle quitte `devoirs` : la
matière d'un devoir **est** celle de son événement. Aux deux endroits, l'un
des deux aurait fini par ranger des notes dans la mauvaise colonne de
bulletin.

**Correction — l'alternance SI/Info n'est pas à coder.** Je l'avais résolue
dans un script (SI puis Info, par planning). Sadik : le staff s'en occupe.
« SI-Info » et « Langues » nomment chacun deux matières sans dire laquelle, et
les départager demande de savoir ce que le centre fait cette année-là. Les six
entrées que ma règle avait produites sont supprimées, et la règle avec. Ces
neuf DS restent sans matière ; la publication les refuse jusqu'à ce qu'on la
pose à l'écran — le manque se voit, et il se répare là où quelqu'un sait.

**Ce que ces trois corrections ont en commun** : j'ai chaque fois transformé
un cas particulier en règle de conception. Un enregistrement fautif ne
condamne pas la règle ; une donnée manquante ne se déduit pas.

## 20 sept. 2026 — l'écran des devoirs n'avait pas à naître au lot 1

**Contradiction — un écran livré que le lot ne demandait pas.** Le lot 1 dit
« l'événement d'agenda qui le fait naître, son barème, son coefficient, ses
cibles d'harmonisation, et la matrice de la règle 10 ». Aucun écran. J'ai
ajouté une liste en lecture seule en me disant que c'était « la plus petite
chose qui se montre » — c'était contourner le critère du § 1 (« le geste
aboutit ») plutôt que le satisfaire. Relevé par Sadik : elle redit l'agenda et
ne sert à rien. Elle le restera jusqu'au lot 3.

**Réponses de Sadik (20 sept.) — pour le lot 3 :**

1. *Un seul DS déroulé à la fois.* Deux grilles ouvertes, ce sont soixante
   lignes de saisie sans savoir laquelle on remplit.
2. *Un filtre en en-tête*, pas un découpage imposé du temps : matière, classe,
   période, trimestre, correcteur. Une filière porte 29 DS dans l'année.
3. *Un devoir a **ses correcteurs**, en principe tous ceux de ses classes* —
   un DS commun à quatre classes se corrige à quatre, chacun prenant les
   copies de la sienne. Liste fermée (les professeurs responsables de la
   matière dans les classes visées), **proposée d'emblée au complet** : on en
   retire, on n'en ajoute pas un par un. Ils entrent dans le filtrage. Posés
   en **règle 26**, rattachés au lot 3 qui fixe les champs de la grille.

   *Première rédaction au singulier, corrigée par Sadik dans la foulée.*

**Chemin écarté — un tableur JS dans l'application (Sadik, 20 sept.).** La
licence n'était pas l'obstacle : vérifié sur npm, `ag-grid-community` (MIT),
`react-datasheet-grid` (MIT), `@glideapps/glide-data-grid` (MIT) et
`@univerjs/core` (Apache-2.0) sont compatibles AGPL-3.0, qui est copyleft sur
notre code et non sur ses dépendances permissives. Seuls Handsontable
(licence propriétaire) et `jspreadsheet-ce` 5 (**aucune licence déclarée**)
sont hors d'atteinte. L'obstacle est la **formule** : elle stockerait du
calculé, ce que la règle 3 interdit. Retenu à la place : l'**import**, en
option du lot 3. Le tableur reste le bon outil, mais dehors.

## 20 sept. 2026 — le déroulé et la saisie (lot 3, première étape)

**Contradiction — `notes.saisie_par` était `NOT NULL`.** Un compte sans fiche
au centre ne pouvait donc pas saisir, alors que `rbac_ecrans` lui accorde
`notes.saisir` — l'administration applicative en est un. Le refus tombait
après tous les autres contrôles, sur une règle qu'aucun plan n'a posée. La
route sœur (`presences.justifiee_par`, 0.03.1) rend cette colonne nullable et
laisse `traces` porter le nom, qui est une **adresse** et répond donc pour
tout le monde. Migration `0028` : la colonne s'aligne. Deux colonnes qui font
le même travail n'ont pas à le faire de deux façons.

**Décision — vider le champ retire la ligne.** « Pas encore corrigé » est un
état, pas une valeur : une ligne sans note ni absence ne dirait rien, et la
contrainte `notes_absent_ou_notee` la refuse de toute façon. C'est ce qui rend
les trois états de la règle 9 lisibles en base sans colonne d'état.

**Recette en ligne (20 sept.)** — DS Maths — MP, 89 élèves sur trois classes
(MP* 32, MP1 28, MP2 29) : l'épreuve entière se déroule d'un bloc (règle 4).
Éprouvés : note avec virgule (13,5 → 13.5), passage à absent, retour à vide,
et les refus `absent_ou_note`, `valeur_invalide`, `hors_epreuve` (un MPSI sur
un DS de MP, et un identifiant inventé). Jetables détruits, 0 note en base.

**Chemin écarté — refuser une note supérieure au barème.** Tentant, mais le
barème est déclaré purement informatif et peut manquer ; en faire une borne
le ferait entrer dans une décision, et bloquerait la saisie tant qu'il n'est
pas su.

## 20 sept. 2026 — le correcteur, et deux déductions corrigées

**Correction — le correcteur appartient à la copie, pas au devoir.** J'avais
posé une table `devoirs_correcteurs` et semé la liste complète à la
publication. Sadik : « le correcteur se décide à la saisie, pas avant »,
« ligne par ligne ». Table supprimée, migrations retirées de `_migrations`,
code reverti — rien n'était commis. À la place : `notes.correcteur_id`
(migration 0029).

**Correction — la liste ne se restreint pas à la classe de l'élève.**
J'allais proposer, sur une copie de MP1, le seul professeur de MP1. Faux : les
copies s'anonymisent et se brassent avant correction. **L'anonymat est hors
périmètre de l'application mais continue de commander sa logique** — c'est
écrit dans la règle 26 et dans `correcteursPossibles`, parce que c'est une
déduction qu'on refait par réflexe.

**Décision — `correcteur_id` n'est pas `saisie_par`.** La première dit qui a
*corrigé la copie* (un professeur), la seconde qui a *tapé la note* (la
scolarité, règle 1). Les confondre rendrait « ce que j'ai corrigé » illisible
dès que la saisie est déléguée, c'est-à-dire toujours.

**Contradiction trouvée en écrivant** — poser un correcteur seul effaçait la
note : le corps ne redisait pas la valeur, et `vide` déclenchait la
suppression de la ligne. L'absence d'un champ était devenue un ordre de
l'effacer. La route lit désormais l'état précédent : ce que le corps ne dit
pas ne change pas.

**Conséquence à assumer** — le correcteur naissant avec la note, le filtre par
correcteur répond à « ce que j'ai corrigé » et non à « ce que j'ai à
corriger ». Cette seconde question se lit dans le compte des copies
manquantes.

**Recette en ligne** — DS Maths — MP : liste fermée à trois (les professeurs
de maths de MP*, MP1, MP2), identique pour les 89 copies ; note posée puis
correcteur posé seul (la note survit) ; `correcteur_hors_liste` sur un
professeur d'anglais. Jetable détruit, 0 note en base.

**Logique rappelée par Sadik (20 sept.), pour que les déductions cessent de
déraper.** Le centre **peut** pratiquer l'anonymat ; un élève n'est donc connu
qu'à la saisie ; le correcteur ne peut pas être déduit avant ce moment ; il se
note **pour la réclamation**, c'est-à-dire après ; et un professeur n'a pas
besoin de savoir ce qu'il *va* corriger — il reçoit des copies physiques,
corrige, rend, et c'est le staff qui saisit. Portée en règle 26, en quatre
temps, parce que c'est la chaîne entière qui manquait et non un de ses
maillons.

**Question ouverte — l'écran du professeur.** Son rôle dans l'application est
très limité. En principe seules l'intéressent les notes de ses élèves, et
dans sa seule matière : l'écran se monterait donc autrement que celui du
staff. *Non tranché* (Sadik, 20 sept.) — à ne pas déduire en attendant.

**Conséquence sur le filtre par correcteur.** Je l'avais annoncé comme
« ce que j'ai à corriger » : cette question n'existe pas, puisqu'un professeur
n'a pas à savoir ce qui l'attend. Reste « qui a corrigé cette copie », qui se
lit sur la ligne. Le filtre en en-tête n'est donc pas posé tant que son usage
n'est pas nommé.

## 20 sept. 2026 — le remplaçant et la rectification (lot 3, suite)

**L'accès borné du remplaçant (règle 23) est branché.** `etendueSurLesNotes`
ajoute la frontière de date à `etendueSurLaClasse` : un `enseigne` ne montre
que les devoirs postérieurs à sa prise de charge, `enseigne_anterieur` fait
sauter la borne. Sans elle, l'accès suivait le transfert **rétroactivement** —
la classe devient sienne, donc son passé aussi. Branché sur les trois routes
qui montrent des notes. Six cas éprouvés.

**Décision — `rectifications.demandee_par` est obligatoire, là où
`notes.saisie_par` ne l'est pas.** Ce n'est pas une incohérence : une note
saisie sans fiche reste imputable (la trace porte l'adresse) ; une **demande**
sans auteur est une demande à laquelle la scolarité ne peut pas répondre. Une
négociation a deux parties.

**Décision — une demande, pas une version.** La note ne bouge que sur
acceptation. Garder deux valeurs obligerait tout ce qui lit une note —
moyenne, rang, bulletin — à choisir laquelle compte. Une demande tranchée ne
disparaît pas : c'est la trace du désaccord. Index unique partiel : **une
seule demande en attente par note**, sinon l'arbitrage est ambigu.

**Contradiction trouvée en recette — le refus avant la forme.** `sans_fiche`
tombait avant les contrôles de forme, si bien qu'une demande vide recevait le
mauvais refus. Une demande mal formée se refuse sur sa forme, quel que soit
l'expéditeur. Réordonné.

**Contradiction trouvée en recette — `11` ≠ `11.00`.** La détection « rien à
rectifier » comparait les notes comme des **chaînes** ; PostgreSQL rend
`11.00` là où l'on tape `11`, donc elle ne se déclenchait jamais et une
demande qui ne demandait rien serait allée jusqu'à l'arbitrage. Comparaison
numérique. **Ni le typecheck ni les épreuves unitaires ne pouvaient la voir** :
il fallait une vraie base.

**Recette en ligne** — demande déposée au nom d'un professeur de maths de MP
(l'API la refuse à `sisadmin`, et c'est voulu), lue dans « À arbitrer » avec
ses deux valeurs, son motif et son auteur ; acceptée → la note passe de 11 à
14 ; `deja_tranchee` au second passage ; `verdict_manquant` sans verdict ;
`valeur_invalide`, `rien_a_rectifier`, `introuvable` vérifiés. **Non couvert
faute de compte** : le dépôt par l'écran d'un vrai professeur. Jetables
détruits — 0 note, 0 rectification.

## 20 sept. 2026 — la règle 2 éprouvée sur de vrais comptes

Deux comptes fournis par Sadik (rangés dans le coffre) : un
`tutor` (Maths, MP2 seulement) et un `superStaff`.

**Boucle complète de la règle 2, bout en bout.** La scolarité saisit 11 ; le
professeur ne peut pas écrire (404) ; il signale 14 avec motif (201) ; il ne
peut ni resignaler (`deja_demandee`) ni trancher (404) ; la scolarité voit la
demande avec ses deux valeurs, son motif et son auteur, et accepte — la note
passe à 14. Les deux noms sont en base : `demandee_par` Sadik BOUJAIDA,
`tranchee_par` Najia BAKAL. Jetables détruits.

**Constat à trancher — l'écran des devoirs montre plus que la portée de
l'EDT.** Le professeur de Maths en MP2 y voit **16 devoirs** couvrant Maths,
Français, Physique et Chimie, et les classes MP*, MP1, MP2. Deux causes, de
natures différentes :

1. `rbac_liens` dit `enseigne → notes → classe`, **sans restriction de
   matière**. Il lit donc les notes de français de sa classe, et peut les
   signaler. C'est la question que Sadik a laissée ouverte (« seules
   l'intéressent les notes de ses élèves, et dans sa propre matière ») ;
2. un DS commun s'ouvre en **entier** dès qu'une de ses classes est dans la
   portée : ouvrir le DS de français de MP2 montre les 89 élèves de MP*, MP1
   et MP2. C'est la règle 4 (l'épreuve est indivisible) et c'est cohérent avec
   la liste des correcteurs, qui ne se restreint pas non plus à une classe.

*Non tranché, et non déduit.* Le second point découle d'une règle posée ; le
premier attend une décision.

## 20 sept. 2026 — le calcul (lot 4)

**Inférence à confirmer — d'où vient la fourchette d'arrivée.** Sadik a dit
que le barème se saisit « à côté de la note minimale et la note maximale
sur 20 », et que la formule n'a besoin que des extrêmes **effectifs**. J'en
tire : les extrêmes effectifs sont le **départ** (prélevés dans les notes), et
ces deux bornes sont l'**arrivée**, saisies par le centre sur l'épreuve.
L'harmonisation est alors une application affine croissante de l'une vers
l'autre.

Conséquence qui en découle et qu'il faut valider : le barème étant purement
informatif, **l'harmonisation est le seul chemin d'une note brute vers une
note sur 20**. Sans fourchette, une épreuve n'a pas de colonne de bulletin.

*Le module ne dépend pas de cette lecture* — la cible y est un **argument**,
pas une constante. Si l'intention était autre, seule la migration 0031 est à
défaire.

**Décision — deux refus plutôt qu'un nombre.** `epreuve_vide` (aucune copie
composée) et `epreuve_sans_etendue` (toutes les copies à la même note). On ne
redresse pas un point : lui choisir une valeur dans la fourchette inventerait
un écart qui n'existe pas. L'étendue constatée revient **avec** le refus,
puisque c'est elle qui l'explique.

**Décision — les rangs se comptent sur les notes brutes.** L'harmonisation est
croissante, donc elle ne change pas l'ordre ; passer par l'échelle
n'apporterait rien et échouerait quand elle refuse. Vérifié en ligne : les
rangs s'affichent avant même qu'une fourchette soit posée.

**Décision — l'arrondi est à part (`pourAfficher`).** Arrondir avant de
moyenner fait dériver le résultat. Une épreuve le pin, et elle a dû être
reprise : mon premier cas (1/3 et 2/3) s'arrondissait symétriquement, donc les
deux moyennes coïncidaient par hasard et ne prouvaient rien.

**Recette en ligne** — quatre copies à 8, 11, 14, 20 sur un DS de MP ;
étendue constatée 8–20, moyenne 13,25 ; fourchette 4–18 ; harmonisées 4 / 7,5
/ 11 / 18, **identiques au calcul à la main**. Rangs 4/3/2/1. Les trois refus
de fourchette (`incomplete`, `inversee`, `invalide`) vérifiés, puis
`epreuve_sans_etendue` en portant les quatre copies à 12. Tout détruit :
0 note, 0 fourchette.

## 21 sept. 2026 — ce que le plan ne portait pas (Sadik)

**Manquement du métier, relevé par Sadik.** Les devoirs d'une matière ne se
valent pas : la moyenne d'un trimestre demande une **grille de coefficients**,
exactement comme la moyenne générale en demande une (règle 12). Le plan n'en
portait qu'une, et aucun écran n'offrait la seconde. Porté en **règle 27**.

**Et une moyenne n'est pas une donnée de la base** (règle 28) : elle se calcule
dans la page après qu'on a posé les coefficients — sinon à quoi bon pouvoir les
changer. Un bouton **Appliquer** la recalcule ; un second, global,
l'**enregistre** en écrasant ce qui s'y trouvait. Tant que rien n'est
enregistré, aucune moyenne n'entre au bulletin — et en prépa, **porter une
moyenne générale est l'exception**.

*Tension à ne pas confondre avec une entorse* : la règle 3 interdit de cacher
un calcul, qui se périmerait en silence. Enregistrer ici est un **gel**, daté,
préliminaire au conseil — le même geste que la production du bulletin.

**Réorganisation** : les devoirs quittent la section *Le temps* pour une
section à eux, avec **Saisie** (scolarité seule) et **Moyennes** (scolarité +
professeur en lecture). Lot **4.1**, inséré après coup et marqué comme tel.

**La question laissée en suspens se règle par là.** « Un professeur voit-il les
résultats des autres classes ? » : pas par les droits, mais par la page —
filtrée d'office sur sa matière et ses classes, barre de filtre masquée.

**Leçon (Sadik, et je la prends aussi).** Nous sommes allés trop vite sur ce
plan : il manquait des faits du métier que je ne pouvais pas deviner, et je ne
les ai pas assez cherchés. Les plans suivants se ficellent avant d'exécuter.

## 21 sept. 2026 — recette du lot 4.1, et une contradiction entre deux plans

**Recette en ligne, deux comptes réels.** Épreuve jetable : deux DS de maths
en MP (12 sept., coefficient 1 ; 10 oct., coefficient 2) et un DS de physique,
notés sur quatre élèves de MP2 et deux de MP1, un absent, fourchette 2–18.

*Scolarité* (superStaff) : trois grilles — MP1/Maths, MP2/Maths, MP2/Physique
— barre de filtre ouverte, quatre champs de coefficient, trois boutons
*Appliquer*. L'harmonisation porte bien sur **l'épreuve entière** : les
extrêmes 4 et 36 viennent de MP1, et les notes de MP2 s'y rangent (10 → 5,
30 → 15, 20 → 10), conformes au calcul à la main.

*Professeur* (tutor, Maths en MP2) : **une seule grille**, MP2/Maths. Pas
d'entrée *Saisie* dans le menu, pas de barre de filtre, coefficients en
lecture (`×1.00`, `×2.00`). Moyennes 13,67 / 6,33 / 10 — soit (5·1+18·2)/3
pour la première. `PUT` d'une note et `PATCH` d'un coefficient : 404 tous les
deux. Aucun débordement horizontal à 375 px pour l'un ni pour l'autre.

Tout détruit ensuite : 0 note, 0 fourchette, 0 barème, aucun coefficient hors
1.00, 40 devoirs — l'état d'avant.

**Contradiction relevée, et laissée telle quelle.** L'écran *Saisie* est fermé
au professeur, mais **ses routes continuent de le servir en lecture** :
`GET /api/sis/devoirs` lui rend 16 devoirs en quatre matières, et la feuille
d'un DS de **physique** lui rend les 89 lignes des trois classes de MP. La
cause est que `etendueSurLesNotes` ne connaît que les **classes** : le lien
*enseigne* ouvre la classe, jamais « la classe dans cette matière ». Les deux
plans se contredisent donc — *Moyennes* restreint à la matière, la feuille
non.

Ce n'est pas une régression du lot 4.1 (le défaut est dans le lot 3, et le
professeur ne peut rien écrire : `peutSaisir` est faux), et ce n'est pas à moi
de trancher : Sadik a explicitement laissé en suspens la forme de l'écran des
notes du professeur — « on ne décide pas sur ce point maintenant ». **Question
posée** : la matière doit-elle devenir un second axe de la portée, à côté de
la classe ?

## 21 sept. 2026 — le gel, et trois choix que le plan ne tranchait pas

La règle 28 dit *qu'*on gèle et *pourquoi*, pas *comment*. Trois points ont dû
se décider, et les voici pour qu'on puisse les défaire.

**1. Geler n'est pas saisir — une action à part.** `notes.geler` s'ajoute au
tableau des droits plutôt que de se glisser sous `notes.saisir`. Saisir écrit
ce qu'un correcteur a mis sur une copie ; geler arrête les chiffres d'un
conseil. Les confondre donnerait le second à qui n'a reçu que le premier, et
interdirait de les séparer le jour où le centre le voudra. Portée : `admin`,
`superStaff`, `staff` — les mêmes que `saisir`. **Question à Sadik** : le gel
doit-il se restreindre à la direction ? La règle 28 le dit « acte du conseil »
et la règle 20 fait de la production des bulletins un acte de la direction ;
j'ai suivi la forme existante plutôt que d'inventer une hiérarchie dans la
scolarité, mais retirer `staff` n'est qu'une ligne.

**2. Un trimestre est exigé.** Geler « toute l'année » donnerait un nombre qui
n'est celui d'aucun conseil, et qu'aucun bulletin ne saurait où lire. Refus
nommé `trimestre_non_choisi` ; le bouton reste éteint tant qu'aucun trimestre
n'est choisi, et son `title` dit lequel il attend.

**3. Le gel ne croit pas le nombre qu'on lui envoie.** La page poste une
portée — un trimestre, des grilles —, jamais des valeurs : sans quoi n'importe
quel appelant écrirait au bulletin ce qu'il voudrait. Le calcul se refait dans
la route, **par le même code** que l'affichage : `moyennesDeLaGrille`, pur,
dans `lib/sis/moyennes.ts`. C'est la seule protection contre le pire défaut
possible ici — un chiffre gelé différent de celui qui était sous les yeux.

Corollaire à l'écran : *Enregistrer* s'éteint tant qu'un coefficient est tapé
sans être appliqué. Sinon l'écran montre une colonne et la base en pèse une
autre.

**Chemin écarté : geler la grille de coefficients avec la moyenne.** Une
moyenne gelée n'est alors plus reproductible si un coefficient change après
coup. Écarté quand même : c'est justement ce qu'un gel *est* — le chiffre que
le conseil a arrêté, pas une recette pour le refaire. La ligne porte en
revanche `devoirs`, le nombre de DS qui y sont entrés, sans quoi une moyenne
tirée d'un seul DS ressemble à une moyenne de trimestre.

**Fuite rattrapée avant la bascule.** Les moyennes gelées se lisaient par
`classe_id` seul : le professeur de maths aurait reçu celles de physique de sa
classe, que sa page ne lui montre justement pas. Filtrées désormais sur les
paires (classe, matière) réellement rendues.

**Recette du gel, en ligne.** Refus d'abord : le professeur 404, le gel sans
trimestre et avec un trimestre 4 refusés `trimestre_non_choisi`, une grille
inventée `rien_a_geler` — la même réponse que pour une grille hors portée, qui
ne dit donc rien de ce qui existe.

Gel du T1 sur MP2/Maths : **13,67 / 6,33 / 10**, soit exactement les nombres
que la page affichait. C'est le contrôle qui comptait — la route et l'écran
passent par le même calcul.

Puis une note portée de 8 à 22 sur 40, et regel : `3 retirées, 3 posées`, les
valeurs deviennent 13,67 / 14,33 / 4,67. La troisième a *baissé* sans que sa
copie bouge — l'épreuve s'est resserrée, et l'harmonisation a suivi. C'est
précisément ce que la règle 3 protège.

Deux notes effacées, regel : `3 retirées, 1 posée`. Une moyenne gelée dont la
note a disparu **disparaît avec elle**, sans quoi le bulletin porterait un
chiffre que plus rien ne soutient. Gel d'un T3 sans copie : `0 posée`.

Fuite vérifiée corrigée : après gel de la physique en MP2, la scolarité voit
`{maths: 3, physique: 2}`, le professeur de maths `{maths: 3}`.

À l'écran : *Enregistrer* éteint sans trimestre (`title` : « Choisir un
trimestre. »), allumé avec, **et éteint de nouveau** dès qu'un coefficient est
tapé sans être appliqué. L'en-tête porte « Arrêtée le 2026-09-21 » ; les
moyennes qui ont dérivé depuis le gel sont marquées, avec la valeur arrêtée
dans leur `title`, et celle qui n'a pas bougé ne l'est pas. Rien à 375 px ne
déborde.

Tout détruit : 0 note, 0 moyenne gelée, 0 fourchette, 40 devoirs. Les six
traces du gel restent — la table est en ajout seul, et c'est ce qu'on lui
demande.

**Manque relevé, non comblé.** Une grille sans aucune note ne s'affiche pas ;
ses moyennes gelées deviennent alors **injoignables par l'écran** — regeler
répond `rien_a_geler`. Le cas ne s'atteint qu'en effaçant toutes les notes
d'une matière après un gel, ce qui ne se produira pas en exploitation, et le
combler demanderait un « dégeler » que le plan ne porte pas. Noté plutôt
qu'inventé.

## 21 sept. 2026 — lot 4.2, les reprises demandées après recette (Sadik)

**Cinq reprises**, portées en règles 29 à 31 et exécutées d'un trait.

**Le professeur retrouve son équipe (règle 29).** Ma restriction du lot 4.1 —
la page épinglée sur *sa* matière, barre de filtre masquée — était juste sur
la forme et fausse sur le fond. Sadik : « *les profs forment d'une même classe
une équipe de coachs (ils préparent à des concours) avec un objectif
commun* ». Il reçoit désormais **toutes les matières de ses classes**, filtre
ouvert. La classe demeure la limite. `sesAffectations` a disparu plutôt que
d'être mise en veille : laissée là, elle aurait re-rétréci la page le jour où
quelqu'un donnerait `geler` à un professeur.

**Contradiction résolue par là.** Le lot 4.1 laissait *Moyennes* restreint à
la matière et la feuille de *Saisie* non — deux plans qui se contredisaient.
C'est *Moyennes* qui avait tort. Il n'y a plus d'écart, et la **question du
second axe de portée est close** : la matière n'en est pas un.

**L'appel quitte l'écran de la scolarité — par le droit, pas par l'écran.**
`superStaff` portait `absences.appeler` (migration 0033 le retire).
Corriger à l'écran aurait laissé le droit ouvert derrière, et la route
l'aurait honoré. `admin` le garde : ce rôle n'est pas un poste, c'est le
recours.

**Chemin écarté : déduire la liste du filtre des absences chargées.** C'eût
été une requête de moins, mais un élève sans absence serait devenu
introuvable — or « aucune absence » est justement la réponse qu'on vient
vérifier. La liste vient des inscriptions, bornée par la même portée.

**Le trou et l'absence se distinguent en base, pas à l'écran.** Une absence
est une ligne de `notes` ; un trou n'est rien du tout. La grille rend les deux
`null` : il a donc fallu faire descendre `absents` jusqu'au module pur, sans
quoi `trousDeLaGrille` aurait compté les absents comme des oublis et rien
n'aurait jamais pu se geler.

**Recette en ligne.** La scolarité n'a plus `absences.appeler` et sa page
perd la section ; le professeur la garde. Filtre par nom : 194 élèves sur 9
classes pour la scolarité, 29 sur MP2 pour le professeur, complétion vérifiée
sur « ABY ». Menu : *Le temps*, *Classes*, **Scolarité**, *L'annuaire*, *Moi*.

Le professeur voit maintenant MP2/Mathématiques **et** MP2/Physique, filtre
ouvert, coefficients en lecture, sans *Dégeler*.

Gel refusé sur grille trouée : **51 trous nommés**, et Othmane DOUZI n'y
figure que pour le DS où il n'a rien — pas pour celui où il est déclaré
absent. Après déclaration des absences, gel accepté : 3 posées.

**Le blocage de la règle 31, reproduit.** Une note retirée pour vérification →
1 trou → regel refusé → les trois chiffres gelés restent, dont celui d'une
élève dont la note n'existe plus. `DELETE` par la scolarité : 3 retirées.
Le professeur : 404.

Tout détruit : 0 note, 0 moyenne gelée, 0 fourchette, 40 devoirs.

**Non éprouvé en ligne, faute de compte.** La branche de portée du dégel — un
compte qui détient `geler` sans porter toute la scolarité — n'existe pas dans
les données : `superStaff` a `portee.toutes`. Le garde-fou est écrit et lu,
il n'est pas constaté.

**Un échec de test non reproduit.** Une exécution de la suite a rendu
`1 failed | 4085 passed`, sans que le rapport nomme le cas. **Cinq exécutions
suivantes sont vertes** (4086 passés). Celle qui a échoué partageait sa
commande avec `tsc` et `lint` ; une expiration sous charge est l'explication
la plus simple, mais elle n'est pas démontrée. Noté ici parce qu'un test
instable dans la porte de bascule finira par bloquer un déploiement sans
raison, et qu'un symptôme sans trace se réessaye.

## 21 sept. 2026 — lot 4.3, l'appel du devoir

**Correction d'analyse, par Sadik.** J'avais commencé à traiter « un devoir
sans séance » comme un cas à refuser proprement. Sa réponse : *« Pour éviter
ce problème à l'avenir le bouton pour Saisie fait les deux : intégration dans
EDT et dans Saisie. Un devoir devient systématiquement lié à une séance. »*
C'est la bonne racine — je soignais le symptôme.

**Contradiction relevée, puis expliquée.** À 9h50, 38 périodes de devoir sur
40 n'avaient aucune séance. À 12h30, une seule. Entre les deux, les traces
disent : `bakal.najia@mpstar.ma`, 29 intégrations entre 10h04 et 10h07 —
Sadik, à la main, pendant que j'écrivais. Le constat était donc juste, et la
règle 32 supprime exactement ce rattrapage manuel : celui qu'il faut penser à
faire, et dont l'oubli ne se voit qu'au moment où l'appel manque.

**Un manque que la réparation a révélé.** Les 140 séances déjà posées
n'avaient pas de `matiere_id` : l'intégration ne la faisait pas descendre
depuis la période. La feuille d'appel affichait « MP* — — », et le surveillant
aurait dû deviner l'épreuve. Corrigé dans `poserLesSeances`, rattrapé par la
migration 0036.

**Question tranchée sans Sadik, et signalée ici.** Retirer la case à cocher
oblige à décider **qui écrit `notes.absent`**. J'ai posé : l'appel, et lui
seul — `reporterLAppelSurLesNotes`. Il **ne recouvre jamais une copie notée** :
un élève qui porte déjà une note a composé, et le marquer absent effacerait
une correction. L'écart se rapporte (`copiesNotees`) au lieu de se trancher.

**Chemin écarté : dériver l'absence de `presences` à la lecture.** C'eût été
une source de vérité unique, mais tout ce qui lit une note — harmonisation,
rangs, trous, moyennes — passe par `notes.absent`. Faire descendre l'appel
dans la colonne existante ne change aucun chemin de lecture ; dériver les
aurait tous touchés.

**Deux gardes-fous refaits sur le bon critère.** La section *Faire l'appel* de
l'écran des absences était d'abord gardée par le droit, puis par « a-t-il des
séances ». Les deux étaient faux : la scolarité détient à nouveau
`absences.appeler` (migration 0035, pour surveiller les DS), et
`edt?prof=moi` lui rend **30 séances** puisqu'elle porte toute la scolarité.
Le critère juste est **l'affectation** : qui n'enseigne pas n'a rien à appeler
ici. Même correction pour la section *Aujourd'hui*, qui s'ouvrait sur le droit
d'appel alors qu'elle parle de qui enseigne ou qui justifie.

**Recette en ligne.** Scolarité : 40 boutons d'appel dans *Saisie*, zéro case
à cocher dans la feuille, section *Faire l'appel* disparue de l'écran des
absences. Professeur : la section lui reste. Fenêtre d'appel d'un DS de MPSI :
titre « Maths — 2026-09-12 », **quatre sections de classe pliables** avec leur
effectif.

Appel d'une salle sur trois : 2 présences, 2 notes absentes, `appelFait` reste
**faux** — une salle oubliée n'est pas un appel fait. Copie notée contredite :
`copiesNotees: 1`, la note 12,00 intacte. Retour à zéro absent : les lignes
d'absence s'en vont, la copie notée reste.

Intitulé de classe pleine ligne : **invisible à 1280 px, visible à 375 px**,
aucun débordement nulle part.

Tout détruit : 0 note, 0 présence, 0 moyenne gelée. Restent deux appels de
Sadik des 14 et 15 septembre — de vraies données, pas les miennes.

## 21 sept. 2026 — le groupe en séance : la lecture l'avait, l'écriture non

**Ce que Sadik demandait existait déjà.** « *Les séances de TP et d'Info : la
liste ne doit contenir que le groupe en séance* » — la feuille le faisait
depuis 0.03. Vérifié en ligne avant de répondre : 14 élèves pour G2, 15 pour
G1, sur 29 en MP2.

**Mais la vérification a trouvé autre chose.** La route filtrait par groupe à
la **lecture** et pas à l'**écriture**. Éprouvé sur l'application : un élève
de G2 déclaré absent sur un TP de G1 — `{"absents":1}`, ligne écrite en base,
**et invisible sur la feuille**. Plus aucun écran ne pouvait la retirer,
pendant qu'elle continuait de compter au récapitulatif et dans la pile à
justifier.

Ce n'est pas qu'une requête forgée : **il suffit qu'un élève change de groupe
entre l'ouverture de la feuille et sa validation**. Le chemin est ordinaire.

**Corrigé par la racine plutôt que par un second filtre.** La règle est sortie
dans `surLaFeuille`, pure, appelée par les deux côtés — un filtre recopié
aurait divergé au premier changement. Quatre épreuves, dont une qui vérifie
explicitement que lecture et écriture rendent la même liste.

**Décidé au passage, et signalé** : un inscrit **sans groupe déclaré** ne
figure sur aucune des deux feuilles. Le mettre sur les deux le compterait deux
fois, sur une seule reviendrait à choisir pour lui. La feuille **compte** ces
inscrits (`sansGroupe`) et l'affiche — les taire les ferait disparaître de
l'appel sans que personne le sache. Aucun n'existe aujourd'hui : les 194
inscriptions ont toutes un groupe.

Vérifié après correction : l'intrus de G2 est écarté, le légitime de G1 passe.
Tout défait, 0 présence.

## 21 sept. 2026 — lot 5, les deux appréciations

**Deux tables plutôt qu'une à discriminant.** Une seule aurait exigé un
`portee = 'trimestre' | 'devoir'` et deux colonnes nulles l'une pour l'autre,
et chaque lecture aurait eu à trancher laquelle compte. Elles n'ont pas la
même clé : l'une se tient par (trimestre, matière), l'autre par devoir.

**Un écran à soi, et c'était forcé.** La saisie des notes est fermée au
professeur (règle 1) ; l'appréciation lui appartient (règle 24). La loger dans
*Saisie des notes* l'aurait rendue inatteignable pour celui-là même qui doit
l'écrire.

**Deux portées distinctes sur le même écran, et c'est voulu.** Il **lit**
toutes les matières de ses classes (règle 29 — il fait équipe) et n'**écrit**
que dans la sienne : commenter à la place d'un collègue n'est pas faire
équipe. Vérifié : MP2/Mathématiques `peutEcrire: true`, MP2/Physique `false`,
29 champs sur 58 cartes.

**Défaut trouvé en recette, et il était invisible au typage.**
`grillesDesMoyennes` consulte `notes/consulter` en dur ; je lui passais le
tableau des liens chargé pour `appreciations`. Aucune ligne ne correspondait,
donc **zéro carte** pour un professeur qui a pourtant ses classes. Corrigé en
lui passant le tableau des **notes** : ce que la grille montre *est* de la
note, et sa visibilité obéit à la règle des notes.

> La leçon est que `liensDeLEcran` et la fonction qui le consulte doivent
> parler du même écran, et que rien dans les types ne l'impose. À surveiller
> au prochain appelant.

**La trace ne porte jamais le texte.** Elle dit qu'on a écrit, pas ce qu'on a
écrit : une appréciation est une appréciation, et le journal n'en est pas la
copie. Vérifié : `retirée — <id>`.

**Recette.** Carte d'Aya ABY : moyenne 13,67, rang 1, ses deux DS à 5 et 18 —
les chiffres qui fondent le commentaire sont sous les yeux de qui l'écrit.
Grille du DS : rangs 4/2/3 pour MP2, parce que le rang porte sur **l'épreuve
entière** (règle 4) et que MP1 tient les places 1 et 5. La scolarité : 86
cartes, **zéro champ**.

Refus éprouvés : la scolarité qui écrit (404), le professeur dans la matière
d'un collègue (404), ni trimestre ni devoir (`appreciation_sans_objet`), 1001
caractères (`texte_trop_long`, avec la longueur). Champ vidé : la ligne s'en
va.

**Hors périmètre, mais corrigé au passage.** Le test instable que j'avais noté
est identifié : `admin-auth-stalwart-access`, un test **amont**, qui expirait
à 5 s sous la charge de 327 fichiers en parallèle — jamais reproductible seul.
La suite étant la porte de `bascule.sh`, un déploiement s'en trouvait refusé
sans raison. `testTimeout` passe à 15 s : cela n'affaiblit aucune assertion,
cela ne règle que la patience du harnais. Trois exécutions vertes d'affilée.

Tout détruit : 0 note, 0 appréciation, 40 devoirs.

## 21 sept. 2026 — lot 6, le catalogue des barèmes

**Ce que la table doit rendre vrai, et comment.** La règle 12 tire deux
conséquences — la grille d'origine ne bouge jamais, un conseil tenu ne change
plus de chiffres. Elles tiennent parce que **rien ne référence un barème** :
aucune clé étrangère ne part du catalogue vers un conseil, et le chargement
**recopie**. C'est l'inverse de ce qu'un schéma normalisé suggérerait, et
c'est écrit dans la migration pour que personne ne « corrige » ça plus tard.

**Deux colonnes ajoutées au-delà du plan, et pourquoi.** `source` : un
coefficient sans provenance ne se vérifie pas. `a_verifier`, vrai par défaut :
un barème relevé n'est **pas** un barème confronté à sa publication, et
laisser croire l'inverse serait le plus sûr moyen de produire une moyenne
générale fausse sur un document officiel. Seul un humain lève le doute —
jamais l'application. `intitule_source` sur la ligne porte le nom de l'épreuve
chez l'école, sans quoi une transcription ne se relit pas.

**Défaut trouvé en recette : un refus qui n'en était pas un.** Le doublon
rendait `base_injoignable` (503) au lieu de `bareme_deja_la`. Cause :
**Drizzle enveloppe l'erreur du pilote** — `error.message` ne dit que
« Failed query: insert into … », et le nom de la contrainte vit dans la
*cause*. Corrigé en vérifiant **avant** d'écrire plutôt qu'en lisant une
chaîne de pilote : ce qui doit se nommer se vérifie. Bornes éprouvées — même
nom sous une autre filière ou une autre école : accepté.

**Ce que ce lot ne livre pas, et c'est délibéré.** Le catalogue est **vide**.
Le plan (§7) annonçait « le travail lui-même, école par école, pour les deux
filières » ; je n'ai rien relevé. **Transcrire un barème de concours est un
travail de source**, et un coefficient inventé produirait une moyenne générale
fausse sur un document qui sert d'appui juridique (règle 11). L'outil est
prêt à le recevoir, chaque barème porte sa source et se déclare *à vérifier*
tant qu'un humain ne l'a pas confronté à la publication.

**Question à Sadik** : veux-tu que je tente un premier relevé — CCINP,
Centrale, Mines pour MP ; BCE, ECRICOME pour ECS — sachant qu'il faudra le
vérifier ligne à ligne, ou préfères-tu que le staff le saisisse depuis les
brochures ?

## 21 sept. 2026 — lot 9, la chaîne de composition (Typst)

Sadik : *« il faut commencer par mettre en place la chaîne de compilation
Typst. Le binaire est installé dans le système. C'est un exécutable autonome
donc il est possible de le copier et de l'utiliser à l'intérieur du docker.
Le bind mount aussi est envisageable. »*

**Version posée : 0.15.1**, `static-pie`, 56 Mo. Vérifiée sur `node:24-alpine`
avant toute décision : elle y tourne telle quelle, et ses quatre polices
embarquées sont disponibles sans qu'aucune police système soit installée.

**Copié dans l'image, pas monté — et c'est un arbitrage.** Le bind mount
marche, Sadik l'envisageait. Mais la version du poste changerait alors sous le
conteneur **sans qu'aucune bascule ait lieu**, et un bulletin ne se
recomposerait plus pareil. `AGENTS.md` le pose pour toutes les briques
extérieures : la version est une contrainte. Copié, il est épinglé avec
l'image, et un `rollback` le ramène avec le reste. Coût mesuré : **400 Mo →
481 Mo**.

`scripts/bascule.sh` le dépose dans le contexte sous `.build/` (hors dépôt),
avec sa version et son empreinte à côté — une dérive se lit, elle ne se
devine pas.

**Chemin écarté, et c'est la découverte du lot : `--input`.** C'était la voie
évidente pour passer les données — `sys.inputs`, lu par `json()`. Mesuré sur
la version posée : **elle plafonne à 128 Ko**, la limite Linux d'un argument
(`MAX_ARG_STRLEN`). 120 Ko passent, 240 Ko rendent `Argument list too long`.
Une classe entière la dépasserait, et l'échec serait un `E2BIG` du noyau **au
moment précis où l'on compose les bulletins du trimestre**.

La source, elle, n'a pas de limite : **1,3 Mo par l'entrée standard compilent
sans broncher**. Les données voyagent donc dans la source.

**Chemin écarté : du JSON dans une chaîne Typst.** Typst sait décoder du JSON,
mais il faudrait l'écrire dans une chaîne Typst, donc l'échapper deux fois —
et les deux syntaxes divergent précisément là où ça compte : **JSON écrit
`\uXXXX`, Typst veut `\u{XXXX}`**. Une appréciation contenant un caractère de
contrôle produirait une source refusée, à la composition. D'où
`typst-valeur.ts`, qui écrit le littéral directement avec **un seul** jeu de
règles, éprouvé par aller-retour contre le binaire réel.

**Tout par des tubes, rien par le disque.** `typst compile - -` : source sur
l'entrée, PDF sur la sortie. Pas de fichier temporaire, donc pas de nettoyage
à oublier, pas de collision entre deux requêtes, rien à effacer si le
processus meurt. Vérifié aussi qu'**aucun cache ni `HOME` inscriptible** n'est
nécessaire tant que le gabarit n'importe rien de `@preview`.

**`--ignore-system-fonts`, délibérément.** Le rendu d'un document officiel
doit être le même partout ; une police installée un jour sur l'hôte ne doit
pas déplacer une mise en page qui fait foi.

**Recette en ligne.** `GET /api/sis/composition` **compose vraiment** au lieu
de lire un numéro de version — un binaire présent n'est pas un binaire qui
marche. Réponse : `tient: true`, 0.15.1, **12 887 octets** produits à partir
de données portant guillemet, barre oblique, accents, tiret cadratin, retour
à la ligne et valeur absente. Dans le conteneur, sous le compte `nextjs` non
privilégié. Le professeur : 404.

Le refus se nomme et porte le message de Typst : éprouvé sur `#panic(…)` →
`typst_refuse — error: panicked with: cassé exprès`.

**Reste du lot 9** : le gabarit du bulletin, la production par intention de la
direction, le gel des chiffres, le jeton d'accès et la journalisation de la
consultation.

## 21 sept. 2026 — lot 7, le conseil

**Ce que la table ne porte pas, et pourquoi.** Aucune liste de classes dans
`conseils` : elle est déjà dans `periodes_classes`, et **la sélection de
l'agenda est le périmètre** (règle 15) — celui du rang comme celui des
grilles qu'on peut charger. La recopier donnerait deux vérités à départager.

**Préparé et réactif à la fois** (règle 16). Les 89 bulletins d'un conseil de
MP se chargent d'un coup, pour qu'avancer et revenir soient instantanés
devant une équipe ; *Recalculer* les reprend tous, parce qu'une note corrigée
déplace des rangs. Rien n'est figé — c'est la règle 3 qui rend la réactivité
gratuite.

**Le rang du bulletin n'est pas celui du DS**, et la recette le montre :
Hicham (MP1) 1er, Aya (MP2) 2e, Benamar (MP2) 3e — **sur les trois classes du
conseil**, pas dans la leur.

**Le refus bruyant de la règle 14, vu en vrai.** Avec la seule matière de
l'en-tête et cinq élèves notés, **84 bulletins sur 89 refusent leur moyenne**
et nomment « Mathématiques ». C'est exactement le cas que la règle dit coûter
cher — une matière de trop sort du calcul tous ceux qui ne l'ont pas —, et il
se voit au lieu de se lire dans une case vide.

**Deux données réelles à corriger par le centre, que les refus ont exposées :**

1. **Le conseil T3 MPSI est daté du 28 juin 2027**, après la fin du troisième
   trimestre (12 juin). Son ouverture refuse `hors_annee_scolaire` en nommant
   la date. Ce n'est pas un défaut du logiciel : le conseil n'a pas de
   trimestre où se ranger.
2. **Il manque le conseil T3 — MP**, et aucun conseil ECS n'est à l'agenda.

**Sadik a créé un barème CCINP pendant que j'écrivais** — il ne porte qu'une
matière pour l'instant. Le chargement dans le conseil a été éprouvé dessus :
`charge: 1`, l'en-tête reçoit Mathématiques ×1, et **le barème n'est pas
référencé** — la recopie est effective (règle 12).

**Ordre des refus, à noter.** Une décision de passage posée au premier
trimestre rend `decision_hors_troisieme_trimestre` **avant** de vérifier que
le mot est connu : à T1 aucune décision n'est valide, quel que soit son nom.
`decision_inconnue` n'est donc atteignable qu'au T3, et n'a pas été éprouvé en
ligne.

**Recette.** Grille d'une autre filière : `grille_hors_filiere`. Appréciation
globale : blancs coupés, posée. Le professeur lit les 89 bulletins de ses
classes (`peutTenir: false`) et son `PATCH` rend 404. Aucun débordement à
375 px.

## 21 sept. 2026 — lot 8, la clôture collective

**Contradiction dans la règle 18, trouvée en recette et corrigée au plan.**

Elle écrit que la voix du superStaff « **ajoute cinquante points** », et
l'illustre « sur cent points de coefficients ». Prise **absolument**, elle se
contredit elle-même dès qu'un conseil pèse peu. Constaté sur l'application :
un en-tête d'une matière ×1 sur trois classes donne un **poids appelé de 3**,
un seuil d'exception de 2,7 — et cinquante points le franchissent seuls,
alors que la règle garantit que la direction **ne peut rien emporter seule**.

Les deux invariants qu'elle énonce — seuil 90 %, professeurs 40 % — ne
tiennent ensemble qu'en lisant la part **proportionnellement** : la moitié du
poids appelé. Sur cent points les deux lectures coïncident, et c'est ce qui
rendait l'illustration trompeuse.

**Interprétation assumée, à confirmer par Sadik.** J'ai pris le
proportionnel, parce que c'est la seule lecture sous laquelle le tableau de la
règle *et* sa garantie sont vrais à toute échelle. Le plan porte la
correction ; `PART_DIRECTION` est la constante à changer si la lecture
littérale était l'intention.

Vérifié après correction, sur un poids appelé de 3 : direction seule 1,5 <
2,7 → ouvert ; direction + un professeur 2,5 < 2,7 → ouvert ; il faut bien
deux professeurs sur trois, **exactement les 40 % que la règle annonce**.

**Le seuil se franchit tout seul**, et c'était un choix : attendre un geste de
plus rendrait la clôture dépendante de qui pense à cliquer en dernier.
Éprouvé — la deuxième voix porte le cumul à 2 sur un seuil de 2, et le conseil
se clôt dans la même requête.

**Ce qui a manqué reste écrit** : `clos_le`, `poids_appele = 3.00`,
`poids_atteint = 2.00`. Un conseil clos à 67 % ne se lit pas comme un conseil
clos à 100 %.

**Ce qui est clos est clos entièrement** (règle 17) : après clôture,
`PATCH` d'un coefficient rend `conseil_clos` (409), et `peutValider` tombe.

**Le poids est figé à la validation, pas recalculé.** L'en-tête bouge jusqu'à
l'appel ; recalculer une voix d'hier avec le barème d'aujourd'hui ferait dire
à quelqu'un autre chose que ce qu'il a dit.

**Deux gardes que la recette a confirmés** : on ne valide pas ce qui se
délibère encore (`validations_non_appelees`), et la présidence ne vote pas
hors mesure d'exception (`preside_sans_exception`).

**L'écran est fait pour un téléphone** (règle 17) : une colonne, 375 px sur
mobile, bornée à 448 px ailleurs, le bouton sous le pouce, et le décompte
lisible sans faire défiler. Vérifié aux deux tailles, sur les deux comptes.

Tout détruit : 0 conseil, 0 validation, 0 note, 0 appréciation. Le barème
CCINP reste — il est de Sadik.

## 22 sept. 2026 — lot 9, les polices et les paquets

Questions de Sadik : *« comment intégrer une police truetype/opentype dans le
chemin de recherche suivi par typst. Comment en général gérer les packages
typst maintenant que le binaire est embarqué dans l'image docker »*.

**La réponse est dans le binaire, et `typst info` la rend** — c'est lui
l'autorité sur la version posée, et il liste ses propres variables :
`TYPST_FONT_PATHS`, `TYPST_IGNORE_SYSTEM_FONTS`, `TYPST_PACKAGE_PATH`,
`TYPST_PACKAGE_CACHE_PATH`. Tout se déclare donc par l'environnement, **et
nulle part ailleurs** : une seconde façon de le dire finirait par contredire
la première.

**Découverte qui décide de tout : le conteneur a une sortie réseau, et
`@preview` s'en sert.** Éprouvé sur l'image en ligne — Typst a **téléchargé**
`@preview/cetz` au moment de compiler. Pour un bulletin, c'est inacceptable :
il ne s'imprimerait pas si un serveur distant tombait, et la version obtenue
n'est épinglée par rien.

**`@local`, lui, ne touche jamais le réseau** — vérifié : un paquet absent
rend aussitôt `package not found`, sans aucun appel sortant. Le style de
maison est donc un paquet local, `@local/azcpge:0.1.0`, qui entre dans
l'image avec le reste.

**Chemin écarté : un cache non inscriptible comme coupe-réseau.** Éprouvé :
Typst 0.15 **télécharge d'abord** et échoue ensuite à écrire. L'appel sortant
a donc bien lieu. Ce que le chemin interdit garantit n'est pas l'absence
d'appel, c'est qu'il **ne peut pas aboutir en silence** — la composition
échoue, et la faute se voit en développement au lieu de se découvrir au
trimestre. Il n'existe pas de mode hors-ligne en 0.15.1 ; c'est le second
verrou, pas le premier. Le premier est la règle : `@preview` est proscrit.

**Défaut posé puis pris par la route d'état.** J'avais écrit
`TYPST_IGNORE_SYSTEM_FONTS=1`. Typst refuse : il attend `true` ou `false`. Ce
qui rend le cas instructif, c'est que **`typst info` ne s'en plaignait pas** —
il affichait « System fonts on » comme si de rien n'était, et seul `compile`
tranchait. C'est exactement ce que la route d'état existe pour attraper : elle
**compose vraiment** au lieu de lire une configuration.

**Liberation vient d'Alpine, et n'est pas recopiée.** `apk add
font-liberation` pose `/usr/share/fonts/liberation`, qu'on ajoute au chemin de
recherche. Metric-compatible avec Arial : un bulletin imprimé ici et relu
ailleurs garde ses sauts de ligne.

**Piège du gabarit, à retenir.** Ma fonction de mise en page s'appelait
`document` — le nom d'un élément natif de Typst. Elle le masquait, et
`set document(title: …)` désignait alors ma propre fonction : *« only element
functions can be used in set rules »*. Renommée `feuille`, avec la raison
écrite dans le fichier.

**Recette en ligne.** `tient: true`, 36 926 octets composés **à travers le
style de maison**, sept familles disponibles dont les trois Liberation,
polices système **coupées**, `@preview` refusé, `@local` résolu sans réseau.

## 22 sept. 2026 — lot 9, le gabarit du bulletin

**Fira Sans, la police du socle** (Sadik). Le socle sert du **woff2**, que
Typst ne lit pas — vérifié. Les TTF viennent de Google Fonts, mêmes dessins,
OFL 1.1, licence embarquée à côté. Cinq coupes seulement (400, 400 italique,
500, 600, et 600 condensé) : les neuf pèseraient 4 Mo pour rien. 2,3 Mo posés.

**Trouvaille utile** : Typst fond Fira Sans Condensed dans la **même famille**,
à `stretch: 75%`. La hiérarchie s'obtient donc par la largeur, sans appeler un
second caractère — c'est ce que font les cartouches et l'en-tête du tableau.

**Les couleurs du centre, relevées et non devinées.** `PWA_THEME_COLOR =
#861932` et `PWA_BACKGROUND_COLOR = #F4EBE3`, que le monogramme confirme
(`#851831` clair, `#d81b46` sombre, `#f4eae2`).

**Le teal reste introuvable.** Sadik le dit sur l'écran de connexion ; il n'est
ni dans la page servie, ni dans les feuilles compilées, ni dans les deux
monogrammes. **Question posée**, et rien inventé : une couleur de marque
approximative sur un document officiel est pire que pas de couleur.

**Trois conséquences que la palette a imposées**, et qui ne sont pas
cosmétiques :

1. **le noir est chaud** (`#1f1b1a`) — un gris-bleu ardoise sur une crème
   beige donne un voile sale ;
2. **les filets sont la crème assombrie** (`#d8cdc4`) — un filet froid
   trancherait à chaque ligne du tableau ;
3. **l'alerte n'est plus rouge.** La couleur de marque *est* un rouge :
   demander au lecteur de distinguer « institution » de « problème » à la
   nuance près, c'est le lui demander en vain. Ce qui manque se dit en
   **italique** et par sa mention. C'est précisément le rôle qu'un teal
   prendrait, s'il existe.

**Ce que le design porte et qu'aucun autre bulletin ne porte** : le pied dit
« clos à N % du poids appelé ». C'est la règle 18 rendue sur le papier — *un
bulletin clos à 71 % ne se lit pas comme un bulletin clos à 100 %* — et nous
pouvons le dire parce que la clôture l'écrit.

**Hiérarchie dans la ligne, pas seulement entre les lignes** : la note de
l'élève en 10 pt medium, les repères de groupe en 7,5 pt gris. Un tableau où
tout pèse pareil ne se lit pas, il se déchiffre.

**Piège pris deux fois, à retenir.** La route d'état composait avec l'ancienne
API du paquet et rendait `unknown variable: section`. C'est le bon
comportement : elle **compose vraiment** au lieu de lire une configuration, et
c'est elle qui a signalé que le paquet avait changé de signature. Un gabarit
et sa sonde doivent évoluer ensemble.

**Recette en ligne.** `GET /api/sis/conseils/{id}/bulletin?eleve=…` rend
50 847 octets de PDF 1.7 sur les vraies données d'un conseil T1 — MP, avec
`Content-Disposition` nommé et `Cache-Control: no-store` (un bulletin se
recompose, il ne se met pas en cache — règle 3). Le professeur : **404** —
§3 du plan, scolarité et direction exclusivement. La consultation est
**journalisée** : `genre: consultation`, l'élève nommé, aucune note ni
appréciation dans la trace.

Tout détruit : 0 conseil, 0 note. Restent le barème CCINP de Sadik et deux
traces de consultation — la table est en ajout seul.

**Reste du lot 9** : le gel des chiffres au moment de produire, le jeton
d'accès à usage unique lié à la session, et la remise aux familles. Jusque-là
la route sert la scolarité, pas les familles — et c'est écrit dans son
en-tête.

## 22 sept. 2026 — lot 9, le paquet Typst généralisé (Sadik)

Sadik : *« la même mécanique produira les planches de colles (0.06). Le
système de production ne doit donc pas être trop spécialisé. »*

**Vérification faite avant de généraliser.** Deux appelants seulement
utilisaient les fonctions de bulletin du paquet Typst : `lib/sis/bulletin.ts`
et la route d'état (`composition/route.ts`, qui compose un document
d'épreuve). Aucun troisième usage à concilier — le bon moment pour reprendre
la forme sans casser quoi que ce soit d'exploité.

**Ce qui portait le vocabulaire d'un seul document, et rien d'autre :**

- `identite(eleve:, classe:, rang-general:, effectif:, moyenne:)` — quatre
  champs nommés en dur, aucun autre document du SIS n'a un « élève » et une
  « moyenne générale » sous cette forme ;
- `mot-du-conseil(texte)` — un nom qui suppose qu'un conseil est la seule
  source d'une voix humaine dans un document.

**Généralisées sans changer un pixel du rendu** (vérifié en image, avant/
après identiques au pavé de couleur près) :

- `bandeau(vedette: none, ..champs)` — des champs quelconques
  `(titre:, valeur:, taille:, poids:, largeur:)`, une vedette optionnelle mise
  en évidence en bordeaux. Le paquet ne sait plus qu'un bulletin a un élève ;
  c'est `bulletin.ts` qui le lui dit en l'appelant ;
- `voix(texte)` — le même bloc bordé, sans savoir qui parle.

**Éprouvé qu'un second document marche sans toucher au paquet.** Un bandeau
Matière / Colleur / Créneau / Salle — le vocabulaire d'une planche de colle,
pas d'un bulletin — compose avec la même fonction, sans vedette, quatre
champs de largeur égale. C'est la preuve que 0.06 pourra composer sans rouvrir
`lib.typ`.

**Piège Typst noté au passage** : `a + if … {} else {}` sur deux lignes ne
continue pas l'expression — Typst termine une expression à la fin de la
ligne, contrairement à ce qu'on attendrait d'un opérateur binaire en position
finale. Il faut parenthéser explicitement pour forcer la continuation.
Documenté dans le commentaire du code, pas seulement ici.

**Un défaut trouvé au passage, sans lien avec la généralisation** : le titre
du bulletin portait du HTML littéral, `1<sup>er</sup> trimestre`, que Typst
n'interprète pas — il l'imprimait caractère pour caractère. Confirmé par
`git diff` que ce n'est pas une régression du refactor : la ligne n'avait pas
été touchée depuis la première version du gabarit. Corrigé avec la syntaxe
Typst native, `#super[er]`, à l'intérieur du bloc de contenu qui reçoit le
titre.

**Convention posée dans `typst/LISEZMOI.md`** : trois étages — le paquet
(style pur, aucun vocabulaire métier), un module `lib/sis/<document>.ts` par
document (source Typst + assemblage de données), une route par document
(droits, journalisation). Un nom de fonction du paquet qui porte le
vocabulaire d'un seul document est le signal qu'elle a dérivé — et c'est
exactement ce qui vient d'être corrigé.

**Recette.** `GET /api/sis/composition` compose toujours (`tient: true`).
Un vrai bulletin du conseil T1 — MP, produit après le refactor : octets
distincts de l'avant (recalcul, normal — les identifiants de police ont
changé), même mise en page à l'image près, plus de `<sup>` littéral dans le
PDF (vérifié par recherche d'octets). Tout détruit ensuite : 0 conseil,
0 note. Reste le barème CCINP de Sadik.

**Incident de permissions, dans la foulée, et refermé.** Un `sed -i` sur
le coffre (correction de `PWA_THEME_COLOR`) a réécrit le
fichier au lieu de l'éditer en place, lui faisant perdre son groupe `deploy`
et bloquant une bascule (`docker compose` : *permission denied*). Le site
n'est jamais tombé — l'ancien conteneur a continué de servir pendant toute la
panne. Réparé par Sadik (`chgrp`, hors de portée de l'agent — droits de
fichiers). Retenu : un fichier dont les droits comptent s'édite par écriture
in situ, jamais par remplacement.

## 22 sept. 2026 — lot 9, le lot de bulletins, et sa mesure (Sadik)

Sadik : *« La génération des bulletins doit aussi être possible par lot, sans
perdre celle individuelle. Ensuite en simulation, mesure du temps nécessaire
pour générer disons 50 bulletins. Le temps de préparation des données ne
doit pas entrer en compte. Seule la partie qui sera effectivement exécutée
une fois le bouton 'générer les bulletins' actionné. »*

**Un lot n'est pas la route individuelle en boucle.** Boucler donnerait N
chargements du conseil — inutile, il ne change pas d'un élève à l'autre — et
surtout **N processus Typst**, dont le coût fixe de démarrage se paierait N
fois. La bonne forme, vérifiée dès l'exploration de la chaîne (22 sept.,
plus haut) : plusieurs `#show: feuille.with(...)` consécutifs composent
chacun leur propre page dans **une seule source**, donc un seul appel à
`composer()`.

**Piège Typst rencontré en le construisant** : `tableau + if … {} else {}`
sur deux lignes ne poursuit pas l'expression — contrairement à l'intuition
d'un opérateur binaire en position finale de ligne, Typst termine
l'expression à la fin de la ligne. Il faut parenthéser explicitement pour
forcer la continuation. Un second cas du même principe que celui déjà noté
pour `bandeau`.

**Refactor sans régression, prouvé et non simplement affirmé.** `bulletin.ts`
se scinde en `IMPORT` + `corpsDuBulletin()` (privé) + `sourceDuBulletin()`
(inchangée) + `sourceDesBulletins()` (nouvelle). Vérifié par un worktree Git
au commit précédent : la même donnée, passée aux deux versions de
`sourceDuBulletin`, rend une sortie **identique octet pour octet** — le
`diff` est vide.

**Le chargement du conseil est partagé** entre la route individuelle et la
route par lot via `lib/sis/bulletin-en-base.ts` (`chargerLeConseilPourBulletin`),
sur le modèle déjà en place dans le dépôt (`conseil-en-base.ts`,
`moyennes-en-base.ts`) : un module pur `bulletin.ts` (source Typst), un module
`-en-base.ts` (la base). La route individuelle en sort **plus courte**
qu'avant, pas seulement inchangée.

**La pagination du pied reste continue sur tout le lot** — 1/50, 2/50… — et
c'est un choix, pas un oubli : un lot se produit pour être imprimé en pile,
et une pile qu'on doit trier se compte en continu, pas bulletin par
bulletin. Vérifié en image sur un lot de 3 : page 3 affiche bien « 3/3 »,
`visa()` correctement plaqué au bas de sa propre page après le `pagebreak()`.

**La route accepte `?classe=`** en plus du conseil entier — un conseil vise
souvent plusieurs classes (règle 15), et rien n'imposait de tout imprimer
d'un coup. Un lot vide (classe inventée) se refuse nommément
(`aucun_eleve`), avant que Typst n'ait à refuser une source sans page.

**La trace reste par élève, même en lot**, et volontairement lancée en
parallèle (`Promise.all`) plutôt qu'en séquence : le bulletin est la donnée
la plus sensible du centre (§3 du plan), et un lot ne doit pas rendre l'audit
plus grossier que le chemin qu'il remplace — mais 50 écritures séquentielles
auraient allongé la réponse d'autant, ce que rien n'imposait ici.

### La mesure

**Défaut trouvé en le préparant, déjà commis dans l'historique — corrigé à
part.** En cherchant où insérer une clé de traduction, la clé voisine
attendue s'est révélée à 80 lignes de son point d'insertion réel. Diagnostic :
**123 lignes des deux locales `fr` et `en` portaient un LF nu** au lieu du
CRLF que tout le reste du fichier observe — une régression que j'avais
moi-même introduite plus tôt dans cette session, dans plusieurs commits
distincts, avec une regex `"cle": .*?$` en mode MULTILINE dont le `.` avale
le `\r` avant que `$` ne s'ancre : `s[m.end()] == '\r'` retombait donc
toujours sur `\n`. Corrigé en un commit séparé, purement mécanique — un
`diff` du contenu débarrassé de tout `\r` est vide des deux côtés, preuve
qu'aucune traduction n'a changé, seule la fin de ligne. Les vingt-quatre
autres locales de Bulwark, jamais éditées, n'étaient pas touchées.

**Protocole.** Cinquante bulletins synthétiques mais réalistes — 3 à 6
matières par élève (le format d'une CPGE), appréciations de longueur
variable dont certaines vides, une ligne sur onze avec une matière sans
note pour exercer le bloc d'alerte — engendrés par le **vrai code de
production** (`sourceDesBulletins`), pas une source écrite à la main.
Composés **dans le conteneur en ligne**, avec les mêmes variables
d'environnement que celles que `composer()` utilise réellement
(`TYPST_FONT_PATHS`, `TYPST_IGNORE_SYSTEM_FONTS=true`, `TYPST_PACKAGE_PATH`,
`TYPST_PACKAGE_CACHE_PATH`), chronométrés par `/usr/bin/time`, cinq passes.

**Ce qui est mesuré, et ce qui ne l'est pas.** Uniquement ce qui court après
que les données sont déjà en mémoire — la construction de la source Typst
et l'appel à `composer()`. Le chargement du conseil (`chargerLeConseilPourBulletin`
— requêtes SQL, calcul des moyennes et des rangs) n'entre dans aucune des
mesures : c'est exactement la ligne que Sadik a tracée.

| | temps réel, médiane sur 5 passes |
| --- | --- |
| 1 bulletin (= la route individuelle) | **≈ 40 ms** |
| 10 bulletins, un seul appel Typst | **≈ 180 ms** |
| 50 bulletins, un seul appel Typst (la route par lot) | **≈ 810 ms** |
| 50 bulletins, 50 appels Typst séparés (la route individuelle en boucle) | **≈ 2 950 ms** (mesuré, pas extrapolé) |

`sourceDesBulletins(50)` : **0,6 ms** en moyenne sur cent passes — sous 0,1 %
du total, négligeable comme attendu.

**Lecture.** Le coût fixe d'un processus Typst — résolution des polices, du
paquet, démarrage — est d'environ 40 ms, et se paie **une fois** dans le lot
contre **cinquante fois** en boucle. Le coût marginal par bulletin
supplémentaire dans un même processus est d'environ 15,7 ms, cohérent entre
la mesure à 10 et celle à 50 (40 + 49 × 15,7 ≈ 810, exactement la valeur
observée). **Le lot compose 50 bulletins en moins d'une seconde, contre
environ trois secondes en appelant la route individuelle cinquante fois** —
un facteur **3,6**, entièrement expliqué par le coût fixe qui cesse de se
répéter.

Fichiers d'épreuve détruits dans le conteneur après mesure ; rien de tout
cela n'a touché la base de données.

## 22 sept. 2026 — le gel n'est pas une moyenne, et le PDF attend la clôture (Sadik)

**Contradiction relevée entre le plan (lot 4.1) et le principe posé cette
session.** Le plan faisait geler à *Moyennes* une **sortie** : le bouton
*Enregistrer* écrivait dans `moyennes_gelees` la moyenne déjà agrégée d'une
matière, par élève et par trimestre (règle 28). Ayant retrouvé, en répondant
« que reste-t-il dans 0.04 », que le gel et la réouverture par mesure
d'exception avaient été longuement discutés sans jamais être construits,
Sadik a posé le principe qui tranche : « La moyenne ne doit pas elle-même
exister comme une valeur dans la base pour être gelable. Elle doit être
recalculée au moment de son import dans le bulletin. Geler les bulletins
revient donc à geler les tuples formés des notes et de leurs coefficients. »
Puis : « Le PDF n'est créé qu'après le gel des bulletins. `moyennes_gelees`
n'est pas sensé exister à la base. On s'en débarrasse. »

**Ce que ça change.** `moyennes_gelees` retirée (migration 0041), avec
`notes.geler` (RBAC) et tout le mécanisme *Enregistrer*/*Dégeler* de
*Moyennes*, qui redevient un aperçu vivant sans acte d'écriture. Une table
neuve, `conseils_notes_gelees`, arrête à la clôture d'un conseil — un
tuple par élève et par devoir, note **déjà harmonisée** (règle 4 : sans quoi
une correction dans une autre classe, dont le conseil n'est pas clos, ferait
dériver un bulletin déjà validé) et coefficient au moment du gel. La moyenne
de matière et la moyenne générale restent des calculs, jamais des colonnes —
recomposées depuis ces tuples à chaque lecture du bulletin, par le même
`moyenne()` qu'ailleurs (règle 28 : l'écran et le gel doivent trouver le même
nombre).

`chargerLeConseilPourBulletin` refuse nommé (`non_clos`, 409) tant que le
conseil n'est pas clos : il n'y a alors rien de gelé à composer. Une fois
clos, les deux routes de bulletin (individuelle et par lot) lisent
`bulletinsGelesDuConseil`, plus jamais `notes` — exactement ce que la règle
20 disait déjà (« le bulletin se produit après la clôture, sur des données
qui ne bougeront plus ») sans qu'aucun code ne l'ait jusqu'ici fait respecter.

**La réouverture, nommée au plan (ligne 853 de l'ancienne version) mais
jamais construite, l'est désormais** : `POST {exception:true}` sur un conseil
`clos` vide les tuples gelés et les validations, et rend l'état à `delibere`
— un nouveau tour de vote, sur des chiffres révisés, sous la mesure
d'exception. Les trois méthodes d'écriture de la route de clôture refusaient
inconditionnellement sur `clos` ; seule `POST` avec `exception:true` l'admet
désormais, les deux autres (`PUT`, `DELETE`) continuant de refuser.

**Chemin écarté : dupliquer les contrôles trous/manquantes entre
`gelerLeConseil` et `problemesDeGel`.** Écrit une première fois en double,
repris pour que `gelerLeConseil` appelle `problemesDeGel` et ne refasse
qu'une lecture de grilles supplémentaire pour les tuples — plus court, un
seul endroit qui sait ce qui bloque un gel.

**Non vérifié en ligne.** Tout ce chantier de ce tour — migration, routes,
écrans — est passé par `npm run typecheck`, `npm run lint` et la suite
`vitest` (332 fichiers, 4156 tests, 0 échec), mais **pas** par une recette
sur de vraies données ni par `scripts/bascule.sh` : la bascule reste à faire,
et avec elle l'épreuve d'un conseil réel mené jusqu'à la clôture puis rouvert.

## 22 sept. 2026 — lot 9, le jeton d'accès (Sadik)

**Question posée, et réponse.** Le jeton donne-t-il accès à un élève déjà
connecté à son propre compte, ou remplace-t-il la connexion (lien magique,
sans compte élève requis) ? Sadik a tranché : le compte élève existant, gaté
en plus par le jeton — « Seul l'élève ayant droit à accès à son bulletin. »
Le rôle `eleve` a déjà des routes en lecture (EDT, agenda, absences, notes,
appréciations) ; le bulletin en gagne une, mais qui ne s'ouvre que sur
présentation d'un jeton posé pour ce compte précis.

**Ce que ça change au plan.** Rien : §3 nommait déjà « un jeton à usage
unique, qui expire, lié à la session » et « le jeton d'accès » comme reste du
lot 9 — ce tour construit ce qui était déjà écrit, pas une révision.

**La forme retenue.** Table `bulletins_jetons` (migration 0042) : un secret
(`valeur`, distinct de l'identifiant de ligne) par (conseil, élève), posé par
la direction (`conseils.tenir`, même garde que la production du bulletin),
consommé par l'élève depuis son propre compte (`bulletin.consulter`, RBAC
neuf pour `eleve` seul). **Au plus un jeton vivant par élève et par
conseil** : en reposer un supprime d'abord ceux qui restaient, pour qu'aucun
lien à usage unique ne reste ouvert en double.

**Consommation atomique.** Un seul `UPDATE ... WHERE consomme_le IS NULL AND
expire_le > now() AND personne_id = <celui qui appelle> RETURNING`, qui ne
peut réussir qu'une fois même sous deux lectures concurrentes du même lien.
Un jeton posé pour un autre élève, expiré, ou déjà consommé rend le même 404
« introuvable » — le refus ne dit pas lequel des trois s'est produit (garde.ts).

**Chemin écarté, à temps.** Premier jet : consommer le jeton, puis composer.
Repéré avant d'aller plus loin — une panne de composition (Typst, ou un
bulletin devenu introuvable entre-temps) aurait brûlé l'unique lien de
l'élève pour un problème qui n'est pas le sien. Corrigé : le jeton se
restaure (`restaurerJetonDeBulletin`) si rien n'a été effectivement remis, et
ne reste consommé que sur un PDF réellement servi.

**Durée retenue, à confirmer : 72 heures.** Le plan ne chiffre rien. Assez
pour que la direction pose le jeton et le remette en main propre — la remise
elle-même reste au chantier 0.04.1, qui décidera d'un canal — sans qu'un lien
oublié traîne indéfiniment. Nommée `JETON_DUREE_MS` dans
`lib/sis/bulletin-jeton.ts`, sur le patron de `SESSION_IDLE_MS` : à ajuster
d'un seul endroit si la valeur ne convient pas à l'usage.

**Écran.** Bouton *Lien élève* sur chaque carte du carrousel, à côté du
bouton *Bulletin* existant — les deux n'apparaissent qu'une fois le conseil
clos (avant, rien n'est gelé à composer, et le bouton *Bulletin* menait déjà
à un 404 sans ce garde-fou côté écran). Le clic pose le jeton et copie le
lien dans le presse-papiers ; rien ne part automatiquement — la remise reste
un geste humain.

**Non vérifié en ligne**, comme le reste de ce tour : `typecheck`, `lint` et
`vitest` passent, aucune recette sur de vraies données.
