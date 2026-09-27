# 0.14 — Journal

## 27 sept. 2026 — l'ouverture

**Question → réponse (Sadik).** La cohorte (nature, élèves, animateurs,
période de vie, droits fixés à la naissance selon la nature) remplace le
groupe de colle, et peut-être le TP. La classe reste l'inscription, sans
activité, avec ses droits d'annuaire. Droits d'une cohorte après sa
création : éditer, lire seulement, commenter (à venir). Une publication de
professeur est une cohorte dont les élèves sont ceux de la classe. Natures
citées : `soutien`, `simulation`, TP, préparation, colle.

**Contradiction — le groupe de colle dans l'inscription.** Décidé le
26 sept. (journal 0.22, lot 3 : « pas de table de groupes »), faute de la
notion. Levée par cette réponse : `inscriptions.groupe_colle` (175 élèves,
migration 0052), `seances.groupe_colle`, `colles_rotation.groupe`,
`periodes_groupes_colle.groupe` passent à la cohorte. Même sort pour
`inscriptions.groupe_tp` et `seances.groupe_id` / `regles_seance.groupe_id`
(lus par `app/api/sis/appel`, `lib/sis/absences.ts` `surLaFeuille`, les
fiches).

**Relevé — l'existant des droits.** `rbac_ecrans` (rôle × écran × action ×
accès) est déjà atomique par action ; `rbac_liens` (lien × écran × action ×
étendue `classe|soi`) ne connaît que la classe ; `lms_droits` (publication ×
adresse × `lecture|ecriture`) et `lms_publications_classes` au LMS. 61
routes appellent `exigerEcran` ou la portée. Le modèle proposé ajoute la
cohorte comme étendue, sans redécouper les écrans.

**Dépendance.** Le lot 5 de 0.22 (« interroge ») attend l'étape 3 de ce
plan : l'animateur d'une cohorte *Colle* est le lien cherché.

## 27 sept. 2026 — les cinq questions

**Questions → réponses (Sadik).**
1. `superStaff` forme les cohortes **officielles** (`colle`, `simulation`,
   `tp`), dans *Scolarité*, avec une nature. Le professeur forme les
   siennes **dans le LMS**, avec une nature **et une catégorie** — celles
   des publications (`lms_categories`).
2. Une cohorte peut croiser les classes. Modale de création : une ou
   plusieurs classes, filtre des élèves par le nom. `simulation` = une
   colle (colloscope, créneaux, colleurs, planches, rapports) **hors
   évaluation** : ni notes, ni moyennes, ni bulletin.
3. `preparation` reste une nature de **séance** (règle de l'emploi du
   temps), pas de cohorte.
4. Les droits se règlent par le **créateur** ; `superStaff` ajoute et
   retire sur toutes.
5. L'import des élèves (colonne « Groupe de colle ») forme les cohortes
   `colle`.

**Tranché sans question.** `soutien` est une nature des cohortes de
professeurs (la liste des officielles ne le porte pas).

## 27 sept. 2026 — la nature, la catégorie, la série

**Question → réponse (Sadik).** « Le soutien est une catégorie » ; puis,
sur l'avis demandé (conformité aux LMS usuels), les quatre recommandations
retenues :
1. **un seul axe, la nature** : `soutien` est une nature ; officielle ou de
   professeur dit où la cohorte vit et qui règle ses droits, pas ce qu'elle
   est ;
2. **la catégorie reste aux publications** (`lms_categories`) ;
3. **la série** porte la partition (groupes de colle, de TP d'une classe) et
   la rotation du colloscope — le *group set* de Canvas ;
4. période de vie et droits par appartenance : conformes (OneRoster
   *academicSession*, rôles d'inscription Moodle).

**Chemin écarté — le soutien en catégorie.** Il mélangeait l'axe du
contenu (`Crs`, `Exo`) et celui du groupe : une cohorte de catégorie `Exo`,
une publication classée `Soutien`. Écarté sur recommandation, accepté par
Sadik.

**Relevé — les mots.** *Cohorte* gardé bien qu'il désigne chez Moodle une
liste d'établissement (proche de notre classe) : *groupe* est pris trois
fois ici (Stalwart, TP, colle). Défini dans `AGENTS.md`, § vocabulaire.

## 27 sept. 2026 — les lots

**Tranché sans question.**
- La partition se tient **en base** : `cohortes_membres` porte `serie_id`
  sous une clé étrangère composite vers (`cohortes.id`, `cohortes.serie_id`),
  unique (`serie_id`, `personne_id`). Ce n'est pas une copie : la clé
  interdit qu'elle diverge.
- Les animateurs d'une cohorte *Colle* se **lisent** dans le colloscope ;
  ils ne se stockent pas.
- Le lot 5 de 0.22 (« interroge ») est absorbé par le lot 3 de ce
  chantier ; 0.22 reprend ensuite au lot 6.

## 27 sept. 2026 — le LMS part en 0.20.1

**Question → réponse (Sadik).** Ce qui touche le LMS (le lot 5, la réserve
du partage Stalwart) quitte 0.14 pour **0.20.1**, suite directe de 0.20 :
0.14 pose la notion côté SIS, 0.20.1 l'applique au LMS. Le lot 5 de 0.14
garde son numéro, marqué déplacé.

## 27 sept. 2026 — lot 1, le modèle

**Contradiction — une série facultative ne tient pas la partition.** Les
lots faisaient `serie_id` nullable. Or une clé étrangère composite dont une
colonne est nulle n'est pas vérifiée (MATCH SIMPLE) : un membre pouvait
échapper à la règle. **Toute cohorte a une série** ; une cohorte isolée (un
soutien) a la sienne, seule. Éprouvé sur la base réelle (transaction
annulée) : doublon dans la série refusé (`cohortes_membres_partition`),
série mensongère refusée (`cohortes_membres_cohorte`), doublon dans une
autre série accepté.

**Tranché sans question.**
- Les natures vivent dans une **table** (`cohortes_natures`, clé
  étrangère), pas dans un `CHECK` recopié dans `natures.ts` comme les lots
  le prévoyaient : c'est la table qui porte leurs droits de naissance et
  `evaluee`, et la clé étrangère suffit à refuser une nature inventée.
- *Clore* une cohorte pose sa fin à aujourd'hui ; elle reste, estompée.
- L'écran ne forme que les natures officielles (`colle`, `simulation`,
  `tp`) ; `soutien` attend 0.20.1.

## 27 sept. 2026 — lot 2, la colle

**Tranché sans question — une lecture, deux formes : la vue
`groupes_de_colle`.** Une trentaine d'endroits lisaient
`inscriptions.groupe_colle`. Plutôt que de leur faire lire deux formes un
à un, la migration 0060 pose une vue : pour une classe qui a sa série
*Colle*, les cohortes ; sinon, l'inscription. Les lecteurs lisent la vue
(`lib/sis/groupes-de-colle.ts`), les écrivains passent par
`poserLeGroupeDeColle`. Le lot 7 retirera la moitié ancienne de la vue.

**Tranché sans question — le nom et la cohorte, côte à côte, jusqu'au
lot 7.** La rotation, les séances, les rattrapages portent désormais
`cohorte_id` à côté du nom (`groupe`, `groupe_colle`,
`periodes_groupes_colle`) ; les lecteurs lisent encore le nom, unique dans
la série. Le lot 7 fait lire l'identifiant et retire le nom.

**Relevé — l'essai de reprise** (`--essai`, transaction annulée) : 7 séries,
62 cohortes, 175 membres, 7 colloscopes, 556 cases de rotation (toutes :
10×10×3 + 8×8×4), 703 séances, 0 rattrapage ; la vue voit 175 élèves avant
comme après.

## 27 sept. 2026 — lot 3, les droits par cohorte

**Tranché sans question.**
- `rbac_cohortes` (nature × qualité × écran × action × étendue
  `cohorte|soi`) est le jumeau de `rbac_liens` ; la portée par classe ne
  change pas de sens : une route qui refuse une classe demande en plus ce
  qu'une cohorte y ouvre (`lib/sis/cohortes-portee.ts`). Ouvert pour
  `colle` et `simulation`, aux animateurs : *Mes classes* (fiches), absences
  en consultation, appel.
- Le colleur d'une série l'anime **toute** (la rotation lui fait passer
  chaque groupe) : il voit les élèves de tous les groupes de la classe. Mais
  il ne tient la feuille d'appel que de **ses** séances — sauf animateur
  nommé de la cohorte. Sans cette borne, il faisait l'appel de la colle
  d'un autre colleur.
- Animer une cohorte (colleur d'un créneau, ou animateur nommé) fait
  deviner `tutor` au palier base (`lib/sis/roles.ts`) : la Contradiction du
  26 sept. (journal 0.22) est levée. Dans l'emploi du temps, « mes
  séances » s'ouvre à lui, et le filtre de l'élève ne s'applique pas.

**Relevé — boujaida.sadik@, base réelle** (0061 jouée dans une
transaction annulée) : MP2 par la classe ; MP\* (32 élèves) et MP1 (28) par
cohorte ; MPSI1 rien ; l'appel de sa colle oui, celui d'une colle d'un
autre colleur de MP\* non.

## 27 sept. 2026 — lot 4, le TP

**Relevé — le groupe de TP dédouble aussi les cours.** `seances.groupe_id`
porte G1/G2 sur 382 séances de **cours** et 318 de TP ; les règles, sur 26.
La série *TP* d'une classe est donc son partage en demi-classes, TP et cours
dédoublés ensemble. Sadik a nommé cette nature « TP » : gardé.

**Tranché sans question.** Une seule vue pour toutes les séries,
`groupes_de_serie` (nature, année, classe, élève, groupe, cohorte) ;
`groupes_de_colle` devient un filtre sur elle, colonnes inchangées. Les
aides deviennent génériques (`lib/sis/groupes-de-serie.ts`) ;
`groupes-de-colle.ts` leur délègue sous ses anciens noms.

**Relevé — l'essai de reprise TP** (transaction annulée) : 9 séries (ECS
comprises), 18 cohortes, 194 élèves, 26 règles, 700 séances ; la vue voit
194 élèves avant comme après.

**Relevé — un défaut du lot 2, trouvé au lot 4.** `groupeDeColleDeLInscription`
(puis `groupeDeLInscription`) corrélait sa sous-requête par
`${inscriptions.personneId}` ; dans une requête qui ne lit qu'`inscriptions`
(liste des élèves, `app/api/sis/personnes/route.ts`, CTE `derniere`),
Drizzle écrit la colonne **sans sa table**, et `personne_id` désignait la
colonne de la vue : chaque élève recevait le premier groupe venu. En ligne
de la reprise de la colle (15 h 56) au correctif `c8e6dc6d` ; les fiches,
*Mes classes*, l'appel et l'import (requêtes avec jointure) étaient justes.
Colonnes qualifiées à la main ; test `sis-groupes-de-serie.test.ts`.

## 27 sept. 2026 — lot 6, la simulation de l'oral

**Tranché sans question.**
- **Un colloscope par classe, année et nature** (`colloscopes.nature`,
  unicité élargie). Les routes et l'écran portent la nature
  (`?nature=`), la colle par défaut : rien ne change pour qui ne la demande
  pas.
- **Ses séances ont leur nature, `simulation`** : le Calendrier la nomme
  « Simulation de l'oral », et Intégrer ne rapproche que les séances de la
  nature de son colloscope. L'appel, l'emploi du temps et *Ma semaine* la
  traitent comme une colle (un colleur nommé, un groupe de sa série).
- **Elle partage les périodes de colle du niveau** : aucune période propre
  n'a été demandée. À revoir si Sadik veut d'autres semaines.
- Ses groupes n'existent qu'en cohortes (série *Simulation*) : aucune
  colonne d'inscription ne les a portés, `poserLeGroupe` n'écrit rien sans
  série.

**Relevé — base réelle** (0063 jouée dans une transaction annulée) : une
série *Simulation* de MP1 (S1, S2), un colloscope de simulation à côté des
7 de colle, Intégrer pose 25 séances `simulation` et ne touche aucune
séance de colle.

## 27 sept. 2026 — lot 7, les groupes quittent l'inscription

**Question → réponse (Sadik).** Avant 0.20.1, finir 0.14 : sortir les
groupes de colle et de TP de l'inscription.

**Tranché sans question.**
- La fiche d'une personne n'édite plus de groupe ; les routes des personnes
  n'en acceptent plus. Les groupes se forment dans *Cohortes* ; l'import
  des élèves pose toujours le groupe de colle, en cohorte (réponse 5).
- *Mes classes* et *Ma fiche* **affichent** encore le groupe, lu dans les
  cohortes : une donnée de l'élève, que l'inscription ne porte plus.
- `poserLeGroupe` n'écrit plus jamais l'inscription : une classe sans série
  (la rentrée suivante) reçoit la sienne, « Colles — X », « TP — X ».
- `scripts/verifier-sis.mjs` vérifiait la contrainte de `groupe_tp` : il
  vérifie celle qui la remplace (nature de cohorte déclarée).

**Relevé — avant de retirer le repli** : 0 groupe de l'inscription hors
cohorte, 0 ligne de la vue par le repli, 0 groupe différent entre les deux
formes. 0064 (vues sans repli) et 0065 (colonnes retirées) éprouvées dans
une transaction annulée : 175 élèves en colle, 194 en TP, avant et après.

**Relevé — `scripts/reprendre-cpge.mjs`**, la reprise historique de
cpgesis, écrit encore `groupe_tp` : rejouée sur une base à jour, elle
échouerait. Laissée telle quelle ; ce qu'elle posait passe désormais par
les cohortes.

**Tranché sans question — le nom d'un groupe se lit chez sa cohorte.** La
rotation, les séances, les règles et les rattrapages ne portent plus que la
cohorte ; leur nom (`G3`) se lit par jointure. L'API des règles garde le
champ `groupeId` (le nom, G1/G2), résolu dans la série *TP* de la classe :
un nom qu'elle ne porte pas se refuse. La feuille d'appel suit une seule
règle (`surLaFeuille`, généralisée) : le groupe de l'élève **dans la série
de la séance**, qu'elle soit de TP, de colle ou de simulation.

**Relevé — avant 0066/0067** : chaque nom a sa cohorte, et c'est la même
(0 écart, rotation, séances de colle et de TP, règles) ; 0 rattrapage par
nom seul. Éprouvées ensemble dans une transaction annulée : 556 cases de
rotation, 1 403 séances de groupe, 369 lignes de vue.

## 27 sept. 2026 — « Groupes », dans l'annuaire

**Question → réponse (Sadik).** Ne pas fermer 0.14. L'écran *Cohortes* de
*Scolarité* a sa place parmi les écrans d'inscription, sous le nom
**Groupes** : la sémantique s'en accommode mieux que l'implémentation, et
seule la direction y écrit, les autres consomment. Modifications,
compatibles 0.14 : une **carte pliable par classe** ; des sections
« Groupes de colle », « Groupes de TP », « Groupes de simulation de
l'oral » (ses groupes ne sont pas ceux des colles). Deux points pour
0.22 : le colloscope désigne-t-il les cohortes de colle — **oui**, depuis
le lot 7 (`colles_rotation.cohorte_id`) — ; la grille des colles dans
*Mes classes*, comme celle des DS (0.22, lot 9, précisé).

**Tranché sans question.** Le mot *cohorte* reste celui du code et de la
base (`AGENTS.md`) ; l'écran dit *groupe*. L'identifiant de l'écran et de
ses droits reste `cohortes` : le renommer déplacerait `rbac_ecrans` sans
rien changer à ce qu'il ouvre.

## 27 sept. 2026 — les sections hors des cartes, un formulaire commun

**Question → réponse (Sadik).**
- Dans *Groupes*, **les sections englobent les cartes** : « Groupes de
  colle », « Groupes de TP », « Groupes de simulation de l'oral », et dans
  chacune une carte pliable par classe. (Le lot 8 avait mis les sections
  dans les cartes : chemin écarté.)
- **Un formulaire commun de création de cohorte**, pour les officielles
  comme pour celles des professeurs (0.20.1) : nature, série, nom, du/au,
  classes, tels quels ; la liste des élèves des **seules classes cochées**,
  avec une case « tous » qui, décochée, décoche tout le monde. **Pour les
  cohortes des professeurs seulement** (allégement des officielles) : un
  sélecteur de **matière**, les **encadrants** par un champ filtrant dont
  chaque nom choisi s'ajoute comme dans le champ « À » de Gmail, les
  **droits** tels qu'aujourd'hui.

**Tranché sans question.**
- `cohortes.matiere_id` (nullable, migration 0068, additive) : la matière
  d'une cohorte de professeur.
- Une cohorte officielle écrite sans encadrants ni droits **garde** ceux
  qu'elle a ; neuve, elle reçoit les droits de sa nature et aucun
  encadrant (ceux d'une colle se lisent dans le colloscope).
- Décocher une classe retire de la liste ses élèves déjà cochés : la liste
  ne montre que les classes cochées, elle ne garde rien d'invisible.

## 27 sept. 2026 — l'import des groupes

**Question → réponse (Sadik).** *Groupes* importe, par le chemin commun
des imports (« la fonction API » : `ImportFichier` et
`/api/sis/import/[action]`). Une modale précède le fichier : un
**intitulé**, et le **type** (colle, TP, simulation de l'oral). Colonnes
reconnues : ID, Nom, Prénom, Classe, Groupe.

**Tranché sans question.**
- L'élève se trouve par son ID ; sans ID, par nom et prénom dans sa
  classe (des homonymes se refusent, sans choix).
- La série neuve prend l'intitulé pour libellé — suffixé de la classe
  quand le fichier en porte plusieurs, puisqu'une série est d'une classe.
  Une série existante garde son libellé : l'intitulé ne renomme rien.
- Un élève déjà dans un groupe de la même nature pour une **autre**
  classe se refuse ligne à ligne ; celui qui change de groupe dans sa
  classe se montre en changement, comme à l'import des personnes.
- L'écriture relève du droit `ecrire` de l'écran `cohortes`.

## 27 sept. 2026 — la clôture

**Question → réponse (Sadik).** 0.14 se clôture : lots 1 à 8 ter clos, le
lot 5 (le LMS) poursuivi dans 0.20.1. Tag `v0.14`.
