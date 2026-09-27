# 0.14 — Les cohortes

Une refactorisation couplée (dizaine `0.1x`) : elle traverse les
inscriptions, le temps, le colloscope, les droits et le LMS. Elle se mène
**avant le lot 5 de 0.22** (le lien « interroge »), qui l'attend : le lien
d'un colleur à ses élèves est exactement celui d'un animateur à sa cohorte.

## 1. Ce qu'est une cohorte 

**La classe** se décide à la rentrée, par l'inscription, et ne bouge plus
de l'année. Elle ne porte aucune activité : elle dit qui est ensemble, et
elle garde ses droits d'annuaire (qui voit la fiche de qui).

**La cohorte** est un regroupement **attaché à une activité**, qui naît et
finit quand l'activité le veut. Elle a :

- **une nature** — ce qu'on y fait : *Colle*, *Simulation de l'oral*,
  *TP*, *Soutien*, et *Cours* (voir § 3) ;
- **des élèves**, ses membres ;
- **des professeurs attachés** — les organisateurs, les animateurs ;
- **une période de vie** — du jour où elle commence au jour où elle finit ;
- **des droits**, fixés à sa naissance selon sa nature (§ 4).

Elle n'existe **pas dans l'annuaire Stalwart** : ni groupe, ni adresse.
Elle vit dans la base du SIS, et ce sont les règles des droits qui lui
donnent effet.

**Elle peut croiser les classes**, comme la colle le fait déjà. Celui qui
la forme choisit une ou plusieurs classes, et retrouve les élèves par leur
nom.

**Deux sortes de cohortes, selon qui les forme.** Ce n'est pas ce qu'elles
*sont* — la nature le dit —, c'est où elles vivent et qui en règle les
droits :

| | les cohortes **officielles** | les cohortes **des professeurs** |
| --- | --- | --- |
| qui les forme | la direction (`superStaff`) | le professeur, selon ses besoins |
| où elles naissent et vivent | SIS › *Scolarité* | le LMS |
| natures | *Colle*, *Simulation de l'oral*, *TP* | *Soutien*, … |

**La nature est le seul axe de la cohorte** : ce à quoi elle sert. La
**catégorie** (`Crs`, `Exo`…) reste celle des **publications** : elle classe
un contenu, pas un groupe. Une publication adressée à une cohorte de
soutien garde sa catégorie — un exercice reste un exercice.

**La série.** Les dix groupes de colle d'une classe forment une **série** :
c'est sur elle que tourne la rotation du colloscope, et c'est elle qui
porte la règle « chaque élève dans un groupe, et un seul ». De même les
groupes de TP d'une classe. Une cohorte hors série (un soutien) n'a pas
cette règle. La partition est ainsi dite là où elle vit, au lieu d'être
supposée d'une nature.

**Les mots, et les standards.** Ce que Moodle et Canvas appellent *groupe*
(un sous-ensemble d'élèves attaché à une activité) s'appelle ici
**cohorte** : le mot *groupe* est déjà pris trois fois — le groupe Stalwart
de la classe, le groupe de TP, le groupe de colle. La *cohort* de Moodle,
elle, ressemble à notre **classe**. La série est le *group set* de Canvas ;
la période de vie, la *session* des standards d'échange (OneRoster).

**La Simulation de l'oral est une colle** : elle s'organise de la même
façon — colloscope, créneaux, colleurs, planches, rapports — et hérite de
tout ce qu'a la colle, **sauf l'évaluation** : ni notes, ni moyennes, ni
bulletin.

## 2. Ce qui devient cohorte

| aujourd'hui | demain |
| --- | --- |
| le **groupe de colle**, champ de l'inscription (`G1`…`G10`) | une cohorte *Colle* par groupe, dans sa classe ; le colloscope, les colles et les rattrapages la désignent |
| le **groupe de TP**, champ de l'inscription (`G1`, `G2`) | une cohorte *TP* par groupe ; l'emploi du temps et la feuille d'appel la lisent |
| — | *Simulation de l'oral* : une cohorte officielle, organisée comme la colle |
| — | *Soutien*, et ce dont un professeur a besoin : ses cohortes, dans le LMS |

**La préparation reste une séance** de l'emploi du temps, au même titre
que le cours ou le TD : elle ne devient pas une cohorte.

**Les groupes de colle et de TP d'une classe forment chacun une série** :
chaque élève est dans un groupe de la série, et un seul. Les autres
cohortes (un soutien) sont hors série : un élève peut être dans plusieurs,
ou dans aucune.

Le groupe de colle avait été logé dans l'inscription le 26 sept. (0.22),
faute de cette notion. C'est ce choix que la cohorte remplace.

## 3. Le cours, cohorte d'une classe

**Une publication de professeur s'adresse à une cohorte.** Le cours — une
matière dans une classe — est une cohorte *Cours* : ses élèves sont **ceux
de la classe**, son professeur est celui de l'affectation. Ses membres ne se
recopient pas : ils se lisent dans les inscriptions, et une arrivée ou un
départ dans la classe vaut pour le cours sans rien toucher.

Une cohorte a donc deux façons d'avoir des élèves : **par la classe** (le
cours) ou **par une liste** (la colle, le TP, le soutien).

## 4. Les droits

Aujourd'hui, un droit dit **ce qu'un rôle peut faire sur un écran** (un
professeur consulte les absences) et **sur qui** (les élèves de sa classe).
Le premier est déjà découpé action par action ; c'est le second qui manque
de finesse : il ne connaît que la classe.

**La cohorte devient un second « sur qui »**, à côté de la classe :

- la **classe** garde ses droits d'annuaire ;
- la **cohorte** donne à ses animateurs et à ses membres les droits que **sa
  nature** prévoit : un colleur voit la fiche des élèves de ses cohortes
  *Colle*, et eux seuls ; un animateur de soutien, ceux de la sienne.

**À sa naissance**, une cohorte reçoit les droits de sa nature ; **son
créateur** les ajuste ensuite. La direction (`superStaff`) garde **un droit
de regard** sur toutes : elle ajoute et retire. Sur ce qu'elle porte (une
publication, une planche, un document), chacun a l'un de ces droits :

| droit | ce qu'il permet |
| --- | --- |
| **éditer** | écrire, corriger, retirer |
| **lire seulement** | voir |
| **commenter** | *à venir* |

**Ce que cela coûte au code.** Les écrans et leurs actions ne changent pas.
Ce qui change : chaque endroit qui demande « sur qui ? » apprend à répondre
aussi par la cohorte — la fiche, les absences, les notes de colle, le LMS.
Le plan le fait nature par nature, en commençant par la colle, parce que
c'est elle qu'attend le lot 5 de 0.22.

## 5. Le LMS et les fichiers — en 0.20.1

**Ce chantier pose la notion ; le chantier 0.20.1 l'applique au LMS**
(Sadik, 27 sept.) : *Mes cohortes* du professeur, les publications
adressées à une cohorte, et la réserve qui suit.

Les pièces du LMS vivent dans Stalwart, où la cohorte n'existe pas.
Partager un dossier à une cohorte voudra dire le partager **à chacun de ses
membres**, et reprendre le partage quand un membre arrive ou part. C'est
faisable ; c'est le coût réel du modèle. **À mesurer sur la version posée
de Stalwart avant de rien promettre** — le cours, dont les membres sont ceux
de la classe, garde en attendant le partage par le groupe de la classe.

## 6. Comment on passe de l'un à l'autre

Sans rien casser en ligne, dans cet ordre :

1. **le modèle** : les cohortes, leurs séries, leurs natures, leurs
   membres, leurs animateurs, leur période, leurs droits ; un écran pour les
   voir et les former ;
2. **la colle** : les groupes de colle deviennent des cohortes, et le
   colloscope, les colles, les rattrapages les désignent. Le code lit
   d'abord les deux formes, puis la reprise se fait ;
3. **les droits par cohorte**, en commençant par la colle — c'est alors que
   le lot 5 de 0.22 reprend ;
4. **le TP**, de la même façon ;
5. **le LMS** : en 0.20.1 ;
6. **la simulation de l'oral**, sur le modèle de la colle, hors
   évaluation ; **les cohortes des professeurs** dans le LMS, avec leur
   catégorie.

## 7. Ce qu'on ne fait pas

- La cohorte ne crée **rien dans Stalwart**.
- La **classe ne change pas** : elle reste l'inscription et l'annuaire.
- Les écrans et leurs actions ne sont pas redécoupés : ils le sont déjà.
- *Commenter* se prévoit dans les droits ; il ne se construit pas ici.

## 8. Tranché (Sadik, 27 sept.)

1. **Qui forme** : la direction forme les cohortes officielles (*Colle*,
   *Simulation de l'oral*, *TP*), dans *Scolarité* ; le professeur forme les
   siennes, dans le LMS.
2. **À travers les classes** : oui. La modale de création choisit une ou
   plusieurs classes et filtre les élèves par leur nom. La simulation de
   l'oral est une colle hors évaluation.
3. **La préparation** est une séance officielle, comme le cours ou le TD :
   pas une cohorte.
4. **Les droits** s'ajustent par le créateur ; la direction ajoute et
   retire, sur toutes.
5. **L'import des élèves** : la colonne « Groupe de colle » continue de
   former les cohortes *Colle*.

6. **Les mots** (sur recommandation, retenue) : la nature seule dit ce
   qu'est une cohorte — *Soutien* en est une ; la catégorie reste aux
   publications ; les groupes d'une partition forment une série ; le mot
   *cohorte* est gardé, défini dans `AGENTS.md`.

## 9. À trancher

Rien pour commencer l'étape 1.
