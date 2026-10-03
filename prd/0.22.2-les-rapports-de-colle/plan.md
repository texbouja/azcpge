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
groupe circulerait avant le passage du second. D'où deux temps — la note
d'abord, l'énoncé ensuite — et deux voies :

**Voie 1 — à l'intention du colleur.** Le colleur publie ses rapports au
moment qu'il juge bon. Tant qu'il ne l'a pas fait, l'élève voit la colle
passée sous sa *Colle de la semaine* et peut **demander son rapport** :
le colleur en est avisé.

**Voie 2 — à la validation.** La clôture de l'évaluation publie les
rapports aussitôt, **sans les énoncés**. Les énoncés rejoignent le rapport
en fin de semaine, **le samedi vers 14 h** ; passé ce délai, un rappel va
au colleur.

**Et dans les deux voies, une case** au moment de publier : *joindre
l'énoncé à l'écran de l'élève*, ou non.

**La copie PDF part au moment où le rapport est complet**, énoncé compris
— par le chemin de tous les courriers du LMS, de l'adresse du colleur vers
celle de l'élève. Une fois, et non à chaque étape : la note seule ne fait
pas de courrier.

**L'énoncé ne se montre jamais avant son heure**, et c'est le serveur qui
le retient, pas l'écran. Un énoncé déposé en fichier (PDF, image) devient
lisible de l'élève à ce moment-là, et pas avant — comme une pièce
programmée du LMS (0.21).

## 4. La direction

**SIS › *Rapports de colle***, pour le `superStaff` : la collecte des
rapports, sans calendrier.

- **une carte par colle**, dès que le colleur en a validé la tenue,
  **énoncé compris** : la direction n'attend pas le samedi ;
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
| **l'élève** | les siens, publiés ; l'énoncé à son heure |
| **le colleur** | ceux de ses colles, comme aujourd'hui |
| **la direction** | tous, dès la validation, énoncés compris |
| **les professeurs de la classe** | inchangé : les évaluations sur les fiches, le relevé de 0.22.1 |
| **le staff** | inchangé |

## 6. Ce qu'on ne fait pas

- **Les banques d'épreuves** des colleurs : hors du chantier.
- **Les familles** : le rapport ne leur est pas envoyé (0.22, § 8).
- Le rapport ne se recopie pas en base sous forme rendue : il se compose à
  la lecture, à partir de l'évaluation et de la planche, telles
  qu'écrites.

## 7. Les lots

| lot | ce qui se montre |
| --- | --- |
| 1 — *Colles* au SIS | l'écran de l'élève : sa semaine, son historique ; *Mes colles* du LMS garde la colle de la semaine |
| 2 — le rapport à l'écran | le rapport en HTML, lu par l'élève ; la section *Rapports* du LMS, filtrée par période et par matière |
| 3 — la publication | les deux voies, la case de l'énoncé, l'énoncé retenu au serveur jusqu'à son heure ; la copie PDF quand le rapport est complet ; *Envoyer* disparaît |
| 4 — demander, rappeler | la demande de l'élève (voie 1) ; le rappel du samedi (voie 2) |
| 5 — *Rapports de colle* | l'écran de la direction : cartes, filtre, période |
| 6 — l'impression | un PDF, un rapport par page ; la borne, mesurée |
| 7 — recette | un élève, un colleur, un `superStaff` jetables ; téléphone et poste ; un énoncé qui ne fuit pas avant son heure, éprouvé de l'élève |

## 8. À trancher

1. **Qui choisit la voie ?** Le centre, une fois pour l'année (*Réglages* ›
   SIS), ou chaque colleur ? *Proposé* : le centre, dans les *Réglages* —
   une seule règle pour tous les élèves, et le colleur garde la case de
   l'énoncé.
2. **Voie 2 : le samedi 14 h, un geste ou une horloge ?** Le colleur
   joint-il lui-même les énoncés, avec le samedi 14 h pour échéance et un
   rappel passé ce délai ? Ou les énoncés se joignent-ils seuls à 14 h, le
   rappel visant alors le colleur qui n'a pas encore clos sa colle ?
   *Proposé* : le geste du colleur — « au moment où le colleur rend le
   rapport complet » —, un seul bouton pour toutes ses colles de la
   semaine.
3. **La case décochée** : l'énoncé manque à l'écran ; manque-t-il aussi au
   PDF du courrier ? *Proposé* : non, le PDF porte toujours l'énoncé — la
   case ne règle que l'écran.
4. **Demander son rapport** (voie 1) : un avis au colleur, distinct de la
   **réclamation** de 0.23, qui va à la scolarité et conteste une note ?
   *Proposé* : oui, un avis au colleur, une fois par colle.
5. **Une carte par colle** : la colle du groupe, avec le rapport de chacun
   de ses élèves dedans ? *Proposé* : oui ; l'impression, elle, met un
   élève par page.
6. **Les simulations de l'oral**, qui paraissent dans *Mes colles* avec les
   colles : ont-elles des rapports, et suivent-elles les mêmes règles ?
