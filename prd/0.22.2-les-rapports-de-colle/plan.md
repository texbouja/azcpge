# 0.22.2 — Les rapports de colle

Sadik, 3 oct. 2026 (`draft.md`) : les colles ont deux écrans, l'un au SIS,
l'autre au LMS, et leurs rôles sont distincts. Mais **pour l'élève et pour
la direction, le partage n'est pas clair** : l'élève n'a pas de *Colles*
dans le SIS, et son *Mes colles* du LMS montre de la scolarité — qui, quand,
où — plutôt que de la pédagogie.

Amende 0.22 (lots 6 et 8) : ce que l'élève voit de ses colles, et ce que
devient le rapport du colleur. **Le rapport cesse d'être un courrier
seulement** : il vit à l'écran de l'élève, et sa copie PDF arrive dans sa
boîte.

## 1. Ce qui change

| aujourd'hui | désormais |
| --- | --- |
| l'élève n'a pas de *Colles* au SIS | **SIS › *Colles*** : sa semaine de colles, et l'historique de ses résultats, matière par matière |
| LMS › *Mes colles* de l'élève : ses colles à venir | un rappel de la **colle de la semaine**, et ses **rapports**, filtrables par période et par matière |
| le rapport est un PDF envoyé par courrier quand le colleur clique *Envoyer* | le rapport est **publié** : lu à l'écran, et sa copie PDF envoyée quand il est complet |
| la direction lit les évaluations fiche par fiche | **SIS › *Rapports de colle*** : tous les rapports, filtrés, imprimables en un PDF |

Ce qui ne change pas : le colloscope, la planche, l'évaluation et sa
clôture, le relevé des professeurs (0.22.1), la grille sur la fiche, le
programme de la semaine (0.28).

## 2. L'élève

### Au SIS : *Colles*

Un écran nouveau, dans la barre de l'élève, en deux sections :

- **la semaine** : ses colles de la semaine — matière, colleur, jour,
  heure, salle, groupe, et le programme publié. C'est ce que *Mes colles*
  montre aujourd'hui, déplacé ;
- **l'historique** : ses résultats, une ligne par matière, une colonne par
  semaine de colle, la note et le colleur — la grille de sa fiche, lue ici
  pour lui seul.

### Au LMS : *Mes colles*

- **la colle de la semaine**, en tête, recopiée à l'affichage — jamais en
  base — pour que l'élève n'ait pas à passer par le SIS ;
- **les rapports**, dans leur section : tous ceux que ses colleurs ont
  publiés, filtrables par **période** et par **matière**. Un rapport s'y lit
  en HTML : la note, les rubriques, les observations, et l'énoncé quand il
  est rendu.

## 3. La publication du rapport

Un colleur peut reprendre **le même énoncé plusieurs fois dans la
semaine**, d'un groupe à l'autre : un énoncé montré lundi au premier
groupe circulerait avant le passage du second. Le but est donc de publier
les énoncés **une fois la semaine achevée**, quand le programme et ses
épreuves sont épuisés.

**Chaque colleur choisit sa voie**, dans ses *Paramètres* : c'est le
premier réglage du LMS, qui y ouvre son groupe comme le courrier a le sien.
Tant qu'il n'a rien choisi, la voie 2 s'applique : la note arrive tout de
suite, et rien ne fuit.

**Voie 1 — à l'intention du colleur.** Le colleur publie ses rapports au
moment qu'il juge bon.

**Voie 2 — à la validation, puis en fin de semaine.** La clôture de
l'évaluation publie le rapport aussitôt, **sans l'énoncé**. En fin de
semaine, le colleur **rend ses rapports complets d'un seul geste**, pour
toutes ses colles de la semaine : énoncé, détail des notes, appréciations,
tout est publié. L'échéance est **le samedi vers 14 h** ; passé ce délai,
un rappel va au colleur.

**Dans les deux voies, une case** au moment de publier : *joindre
l'énoncé à l'écran de l'élève*, ou non. Décochée, l'énoncé manque à
l'écran en cours de semaine ; le geste de fin de semaine le publie.

**Le geste revient au colleur parce que les PDF sont les siens** : ils se
composent et partent en son nom, de son adresse, et le socle ne le fait
pas à sa place.

**La copie PDF porte toujours le rapport complet** — énoncé, notes,
appréciations —, quel que soit le chemin qui la produit, l'impression de
la direction comprise. Elle part dans la boîte de l'élève **au moment où
le colleur rend le rapport complet**, une seule fois : la note seule ne
fait pas de courrier.

**L'énoncé ne se montre jamais avant son heure**, et c'est le serveur qui
le retient, pas l'écran. Un énoncé déposé en fichier (PDF, image) devient
lisible de l'élève à ce moment-là, et pas avant — comme une pièce
programmée du LMS (0.21).

## 3 bis. Le fil d'une colle

Sous chaque colle, l'élève a **une zone de commentaire**. Le colleur ne
voit pas le même écran : le commentaire prend donc **le chemin des
réclamations** (0.23), adressé **au colleur** et non à la scolarité. Sa
réponse s'affiche comme une réponse au commentaire, sous la colle.

C'est par là que l'élève **demande son rapport** quand il tarde, et plus
largement **prend contact avec ses colleurs** pour un conseil. Le
commentaire accepte les formules : il est gardé tel qu'écrit, KaTeX
compris, et rendu à l'affichage.

## 4. La direction

**SIS › *Rapports de colle***, pour le `superStaff` : la collecte des
rapports, sans calendrier.

- **une carte par élève et par colle**, dès que le colleur a validé la
  tenue de la colle, **rapport complet, énoncé compris** : la direction
  n'attend pas la fin de la semaine ;
- **le champ de filtre unique**, à critères cumulables — matière, niveau,
  classe, colleur, élève —, celui de *Publications* au LMS (0.26) ;
- **la période** en en-tête : jour, semaine, mois, trimestre, année ;
- **Imprimer** : un seul bouton, un seul PDF, **un rapport par page**, tous
  ceux que l'écran montre sous le filtre et la période actifs. Le centre
  archive sur papier.

L'impression d'une année entière peut faire des milliers de pages. Le lot
de l'impression **mesure** ce que la machine compose en un temps
raisonnable, et pose une borne au-delà de laquelle l'écran demande de
resserrer le filtre (0.40, axe G).

## 5. Qui voit quoi

| qui | ce qu'il voit des rapports |
| --- | --- |
| **l'élève** | les siens, publiés, une carte par colle ; l'énoncé à son heure ; le fil de chaque colle |
| **le colleur** | ceux de ses colles ; les fils que ses élèves lui adressent |
| **la direction** | tous, dès la validation, énoncés compris |
| **les professeurs de la classe** | inchangé : les évaluations sur les fiches, le relevé de 0.22.1 |
| **le staff** | inchangé |

## 6. Ce qu'on ne fait pas

- **Les banques d'épreuves** des colleurs : hors du chantier.
- **Les familles** : le rapport ne leur est pas envoyé (0.22, § 8).
- **Les particularités des simulations de l'oral** : elles suivent les
  règles des colles, rien de plus ; ce qui les distingue attend son
  chantier.
- Le rapport ne se recopie pas en base sous forme rendue : il se compose à
  la lecture, à partir de l'évaluation et de la planche, telles
  qu'écrites.

## 7. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — *Colles* au SIS | l'écran de l'élève : sa semaine, son historique ; *Mes colles* du LMS garde la colle de la semaine |
| 2 — le rapport à l'écran | le rapport en HTML, une carte par colle, lu par l'élève ; la section *Rapports* du LMS, filtrée par période et par matière |
| 3 — la voie du colleur | le groupe LMS des *Paramètres* ; le choix de la voie |
| 4 — la publication | les deux voies, la case de l'énoncé, le geste de fin de semaine ; l'énoncé retenu au serveur jusqu'à son heure ; la copie PDF complète quand le rapport l'est ; *Envoyer* disparaît |
| 5 — le fil et le rappel | le commentaire de l'élève sous la colle, adressé au colleur par le chemin des réclamations, formules rendues ; la réponse du colleur ; le rappel du samedi |
| 6 — *Rapports de colle* | l'écran de la direction : cartes, filtre, période |
| 7 — l'impression | un PDF, un rapport complet par page ; la borne, mesurée |
| 8 — recette | un élève, un colleur, un `superStaff` jetables ; téléphone et poste ; un énoncé qui ne fuit pas avant son heure, éprouvé de l'élève |

## 8. Tranché (Sadik, 3 oct.)

1. **La voie se choisit par le colleur**, dans ses *Paramètres* — le premier
   réglage du LMS. Sans choix, la voie 2 (choix de l'agent : rien ne fuit).
2. **Fin de semaine : un geste du colleur**, pour toutes ses colles : seul
   le colleur compose et envoie ses PDF. Le but : publier les énoncés une
   fois la semaine et ses épreuves épuisées.
3. **La case** retient l'énoncé de l'écran en cours de semaine ; le geste
   de fin de semaine publie tout — énoncé, détail des notes,
   appréciations. **Le PDF porte toujours le rapport complet**, quel que
   soit le chemin, l'impression de la direction comprise.
4. **Un fil sous chaque colle**, par le chemin des réclamations, adressé
   au colleur ; sa réponse s'affiche en réponse. L'élève y demande son
   rapport et y cherche conseil. KaTeX, gardé brut, rendu à l'affichage.
5. **Une carte par élève et par colle** ; l'élève ne voit que les siennes.
6. **Les simulations** suivent les mêmes règles ; leurs particularités
   restent hors du chantier.

## 9. Recette de l'agent (3 oct., en ligne)

Migrations 0097 à 0101, additives, passées avant chaque bascule, sauvegarde
d'abord. Un `superStaff` jetable, recréé à chaque lot, détruit et recompté
(ses deux moitiés) ; l'élève et le colleur par *Voir comme* sur la
démonstration, qui publie désormais ses rapports et a été reposée à la
fin. Téléphone émulé (iPhone 13) et poste (1400 px).

| lot | contrôlé |
| --- | --- |
| 1 | *Colles* au SIS : la semaine, ses flèches ; l'historique, une ligne par matière ; aucune observation ne part ; refusé au superStaff (404) ; *Mes colles* garde *Cette semaine* |
| 2 | les rapports de l'élève : complets les semaines achevées, **sans énoncé la semaine en cours — absent de la réponse du serveur** ; formules rendues ; filtre matière |
| 3 | la voie dans *Paramètres › LMS › Colles* ; la voie 2 sans choix ; une voie inconnue refusée (400) ; le superStaff, qui ne publie pas, n'en a pas |
| 4 | *Rendre complets* : avant, l'énoncé retenu ; après, le rapport complet, le PDF parti de l'adresse du colleur ; *Ma fiche* sans observations ; l'élève n'a pas le geste (404) |
| 5 | le fil sous la colle : l'élève écrit, formule rendue ; le colleur lit et répond dans la fiche de l'élève ; `?eleve=` d'un autre ne rend que le sien ; ni la scolarité ni le superStaff ne l'ouvrent ; le fil n'est pas une réclamation |
| 6 | *Rapports de colle* : les vrais rapports de l'année, rien de la démonstration ; le filtre par classe, au serveur et à l'écran ; l'élève n'y entre pas (404) |
| 7 | *Imprimer* : un PDF, une page par rapport (4 pour 4) ; l'impression refusée à l'élève (404) |

Rien ne déborde, nulle part. Corrigé en chemin : l'en-tête du colleur à
l'étroit ; *Année* perdue au premier chargement ; le champ de filtre qui
proposait des enseignants ; un énoncé vide qui gardait son titre ; les
énoncés déposés illisibles par la direction (journal).

Reste : un énoncé
déposé réel, lu par l'élève et par la direction, quand son colleur aura
rouvert sa colle.

Le rappel des rapports est planifié depuis le 3 oct. (samedi 14 h passé et dimanche) ; son premier passage, le soir même, a rappelé un colleur.

## Clôture

**Clos le 7 nov. 2026.** Ce qui restait (« la ligne de crontab du rappel des rapports ») : le rappel des rapports, et sa ligne de crontab, sont retirés depuis le 7 oct. : *Mes tâches* porte l'échéance (0.29.2, `43c6fbde7`).
