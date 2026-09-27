# 0.14 — Les cohortes : exécution des lots

Écrit **pour le modèle qui exécute** un lot sans avoir suivi la
conversation. `plan.md` dit *quoi* et *pourquoi* ; ce fichier dit *où* et
*comment*. En cas de désaccord, **le plan fait foi** : on s'arrête, on
consigne une Contradiction au journal, on pose la question à Sadik.

Relevés du 27 sept. 2026, contre le dépôt à `c0be2613`. Un chemin cité ici
a pu bouger : on le vérifie avant de s'y fier.

---

## A. Avant tout lot — lire, dans cet ordre

`AGENTS.md` (vocabulaire : classe, cohorte, série, catégorie), `FOUNDATIONS.md`
(décisions 8 et 9), `prd/README.md`, `plan.md`, `journal.md` **en entier**,
puis `prd/0.22-les-colles/lots.md` § B : **les règles du dépôt y sont
rappelées et valent ici à l'identique** — commits et bloc de fin
(`Chantier: 0.14`), journal, bascule sous `deploy` en tmux, migrations
(suivante : `0059`), droits, heures murales, écran sans commentaire,
traductions CRLF, jetables `epreuve-014-*`, livré = vu téléphone et poste,
gates.

## B. Règles propres au chantier

1. **Deux formes, puis la reprise.** Chaque lot qui déplace une donnée
   (groupe de colle, de TP) se fait en trois passages distincts : migration
   **additive** (colonnes et tables neuves) ; code qui **lit les deux
   formes**, préfère la neuve, bascule ; **reprise** des données par un
   script d'exploitation rejouable (`scripts/reprendre-les-cohortes.mjs`,
   `--appliquer`, sauvegarde et trace). **Le retrait** des anciennes colonnes
   est un lot à part, en fin de chantier, jamais dans le même passage.
2. **Rien de recopié.** Une cohorte « par la classe » lit ses élèves dans
   les inscriptions ; les animateurs d'une cohorte *Colle* se lisent dans le
   colloscope. Ne se stocke que ce qu'on a choisi à la main.
3. **La partition vit dans la série**, et la base la tient : unicité
   (`serie_id`, `personne_id`) sur les membres, par une clé étrangère
   composite vers (`cohortes.id`, `cohortes.serie_id`) — pas par un
   contrôle dans le code seul.
4. **Aucun effet dans Stalwart** dans ce chantier : le partage des
   fichiers du LMS se mesure et se décide en 0.20.1.

## C. Ce qui existe déjà, et sert

| besoin | où |
| --- | --- |
| groupe de colle, lu partout | `inscriptions.groupe_colle` (migration 0052) ; `lib/sis/groupe-colle.ts` ; import `lib/import/personnes.ts`, `declarations.ts` ; fiches `components/sis/carte-personne.tsx`, `ma-fiche.tsx`, `classes.tsx`, `grille.tsx` ; routes `app/api/sis/personnes/…`, `moi` |
| rotation, colles, rattrapages | `colles_rotation.groupe`, `seances.groupe_colle`, `periodes_groupes_colle` ; `lib/sis/colloscope-en-base.ts`, `colles-seances.ts`, `rattrapage-en-base.ts`, `seances-de-la-periode.ts`, `ma-semaine-en-base.ts` ; `app/api/sis/edt`, `appel/[seanceId]`, `calendriers/[classeId]`, `colloscope/*` |
| groupe de TP | `inscriptions.groupe_tp` (`G1`/`G2`, `GROUPES` dans `app/api/sis/personnes/route.ts` et `[id]/route.ts`) ; `seances.groupe_id`, `regles_seance.groupe_id` ; `lib/sis/absences.ts` `surLaFeuille` ; `app/api/sis/regles`, `appel` |
| droits | `rbac_ecrans` (`lib/sis/garde.ts`), `rbac_liens` (`lib/sis/liens.ts`, étendues `classe|soi`), portée `lib/sis/portee.ts` (20 appelants) ; rôle deviné `lib/sis/roles.ts` `estTuteur` |
| LMS | `lms_publications_classes`, `lms_droits` ; `lib/lms/acces.ts`, `publications.ts`, `cours.ts` ; `app/api/lms/publications`, `cours` ; catégories `lms_categories` |
| écrans | `components/sis/nomenclature.tsx` (`ECRANS`, `THEMES`, `segmentDe`), `sis-app.tsx` ; tests `components/sis/__tests__/` |

---

## Lot 1 — le modèle *(clos)*

Livré (`14e40dcf`, `982c7913`, `dad02f88`), migration 0059 passée. Écrit
réel vu sous jetable avec session simulée (un jetable ne peut pas être
`superStaff`) : l'écriture sous le compte de la direction reste à voir par
Sadik.

**Se montre** : SIS › *Scolarité* › *Cohortes* : les cohortes officielles
de l'année par nature et par série ; la direction en forme une, la corrige,
la clôt.

1. **Données** (migration `0059`, additive) :
   - `cohortes_natures` — `id` (`colle`, `simulation`, `tp`, `soutien`),
     `officielle` (booléen), `evaluee` (booléen : `simulation` faux),
     `droit_membres`, `droit_animateurs` (`editer|lire|commenter` : les
     droits donnés à la naissance). Semée par la migration ;
   - `cohortes_series` — `id`, `annee`, `nature`, `libelle`, `cree_par` ;
   - `cohortes` — `id`, `annee`, `nature`, `serie_id` nullable, `nom`
     (`G3`), `debut_le`, `fin_le` (la période de vie), `origine`
     (`officielle|professeur`), `membres_par` (`liste|classe`),
     `droit_membres`, `droit_animateurs`, `cree_par`, `cree_le` ; unique
     (`id`, `serie_id`) pour la clé composite ; unique (`serie_id`, `nom`) ;
   - `cohortes_classes` — (`cohorte_id`, `classe_id`) : les classes où elle
     puise ;
   - `cohortes_membres` — (`cohorte_id`, `serie_id`, `personne_id`), clé
     étrangère (`cohorte_id`, `serie_id`) → `cohortes` (`id`, `serie_id`),
     unique (`serie_id`, `personne_id`) : **la partition** ;
   - `cohortes_animateurs` — (`cohorte_id`, `personne_id`).
   Natures dans `lib/sis/natures.ts` (liste une fois, testée contre le
   `CHECK`, patron `sis-natures.test.ts`).
2. **Droits d'écran** : `cohortes` — `consulter` (`superStaff`, `staff`),
   `ecrire` (`superStaff`). Migration, patron 0055.
3. **Routes** `app/api/sis/cohortes` (`GET` l'année ; `POST`) et
   `[id]` (`PUT`, `DELETE` — refusé si la cohorte est désignée par un
   colloscope ou une séance). Lecture pure et testée de ce qui se pose
   (`lib/sis/cohorte.ts`) : nature officielle, période dans l'année, élèves
   inscrits dans les classes choisies, partition.
4. **Écran** `components/sis/cohortes.tsx` + modale : nature, série
   (nouvelle ou existante), nom, période, **une ou plusieurs classes**,
   élèves **filtrés par le nom**, animateurs, droits (préremplis par la
   nature). Entrée `COHORTES` dans *Scolarité*.
5. **Tests** : partition refusée en base (transaction annulée sur la base
   réelle), lecture de la modale, droits de la route (404 hors rôle).

## Lot 2 — la colle *(clos)*

Livré (`1237b00e`, `77d6c63b`), migration 0060 passée, reprise appliquée le
27 sept. (7 séries, 62 cohortes, 175 élèves ; sauvegarde
`.build/sauvegardes-sis/avant-reprise-colle-*.json`). Voir le journal : la
vue `groupes_de_colle`, le nom et la cohorte côte à côte jusqu'au lot 7.

**Se montre** : les groupes de colle sont des cohortes *Colle*, une série
par classe ; tout ce qui les nommait les désigne.

1. **Migration `0060`** (additive) : `colles_rotation.cohorte_id`,
   `seances.cohorte_id`, `periodes_cohortes` (`periode_id`, `cohorte_id`)
   à côté de `periodes_groupes_colle`.
2. **Code aux deux formes** : lire `cohorte_id` quand il est posé, sinon le
   nom. Import du colloscope (`lib/import/colloscope-verification.ts`) :
   un nom de la rotation se résout dans la série *Colle* de la classe.
   Import des élèves : la colonne « Groupe de colle » pose l'appartenance à
   la cohorte (Sadik : oui). Fiches et grilles : le groupe se lit par la
   cohorte.
3. **Bascule**, puis **reprise** (`scripts/reprendre-les-cohortes.mjs
   colle`) : une série « Colles — <classe> » par classe, une cohorte par
   nom porté, ses membres depuis `inscriptions.groupe_colle` ; puis
   `cohorte_id` sur la rotation, les séances, les rattrapages. Compter
   avant et après (175 élèves, 7 classes au 27 sept.).
4. **Tests** : les suites du colloscope, d'Intégrer, du rattrapage, de *Ma
   semaine*, de l'appel, passent sur les deux formes.

## Lot 3 — les droits par cohorte *(clos)*

Livré (`18e9cfcf`), migration 0061 passée. Épreuve en ligne (27 sept.) : un
colleur jetable sans affectation, animateur d'une cohorte de deux élèves
jetables — deviné `tutor`, *Mes classes* : MP1 (2), fiches de MP1 : ses
deux élèves, fiches de MP2 : 404 ; emploi du temps et *Ma semaine* ouverts.
Tout retiré, annuaire recompté (292). Le lot 5 de 0.22 est clos avec lui.

**Se montre** : un colleur, même extérieur et sans classe, ouvre la fiche
des élèves de ses cohortes *Colle*, et d'eux seuls ; il voit ses colles
dans *Ma semaine* et tient leur feuille d'appel. **Reprend le lot 5 de
0.22**, qui ne s'exécute plus à part.

1. `rbac_cohortes` — (`nature`, `qualite` `animateur|membre`, `ecran`,
   `action`, `etendue` `cohorte|soi`), sur le patron de `rbac_liens` ; ce
   qu'une cohorte *Colle* ouvre à ses animateurs : fiche en lecture,
   grille des colles, feuille d'appel de ses séances, écriture de **ses**
   évaluations.
2. **Animateurs d'une cohorte *Colle*** : lus dans le colloscope (les
   colleurs des créneaux de la classe), jamais recopiés.
3. `lib/sis/portee.ts` gagne l'étendue par cohorte **sans changer le sens
   d'aucun appelant** : lire les 20 appelants d'abord, étendre, puis
   brancher un par un (fiche, absences, appel, *Ma semaine*, EDT).
4. `lib/sis/roles.ts` : l'animateur d'une cohorte officielle est `tutor`,
   comme celui qui a une affectation (journal 0.22, 26 sept.).
5. **Tests d'attaque** (patron `lib/__tests__/sis-attaque.test.ts`) : un
   colleur ne lit pas un élève d'une autre cohorte (404), ni en changeant un
   identifiant. Épreuve en ligne : un jetable `tutor` sans affectation,
   animateur d'une cohorte de deux élèves jetables.

## Lot 4 — le TP *(clos)*

Livré (`334b7f96`, `c8e6dc6d`), migration 0062 passée, reprise appliquée le
27 sept. (9 séries, 18 cohortes, 194 élèves, 26 règles, 700 séances ;
sauvegarde `avant-reprise-tp-*.json`). Le groupe de TP dédouble aussi les
cours (journal).

**Se montre** : les groupes de TP sont des cohortes *TP*, une série par
classe ; l'emploi du temps, les règles et la feuille d'appel les désignent.

Même forme que le lot 2 : migration additive (`regles_seance.cohorte_id`),
code aux deux formes (`surLaFeuille`, `app/api/sis/regles`, `appel`,
fiches, `GROUPES`), bascule, reprise (`… tp`, depuis
`inscriptions.groupe_tp`), tests.

## Lot 5 — le LMS *(déplacé)*

**Déplacé vers 0.20.1** (Sadik, 27 sept.) : 0.14 pose la notion, 0.20.1
l'applique au LMS. Le numéro reste, pour que les renvois restent justes.

## Lot 6 — la simulation de l'oral *(clos)*

Livré (`c1660a35`), migration 0063 passée. Un colloscope par classe et par
nature ; séances `simulation` ; choix de nature en tête de l'écran, vu en
ligne. Elle partage les périodes de colle du niveau (journal).

**Se montre** : une simulation se pose et se déroule comme une colle
(colloscope, créneaux, colleurs, planches, rapports) et n'apparaît dans
aucune note, moyenne ni bulletin.

1. `colloscopes.nature` (`colle|simulation`), défaut `colle` ; l'écran
   *Colloscope* choisit la nature ; tout le chemin de la colle s'y prête.
2. `cohortes_natures.evaluee = faux` : les lots 7 et 9 de 0.22 excluent la
   simulation de la grille, des moyennes et du bulletin.

## Lot 7 — le retrait des anciennes formes *(fait)*

Livré (`1d71dea3`, `d34634af`, `535df740`, `c261ea07`), migrations 0064 à
0067, les destructives seules dans leur passage. L'inscription ne porte
plus aucun groupe ; rotation, séances, règles, rattrapages ne portent que
la cohorte.


Après reprise **et** vérification en ligne de chaque lot : retirer
`inscriptions.groupe_colle`, `inscriptions.groupe_tp`,
`colles_rotation.groupe`, `seances.groupe_colle`, `seances.groupe_id`,
`regles_seance.groupe_id`, `periodes_groupes_colle`. Migration
destructive, **seule dans son passage**, sauvegarde d'abord. `Reste: rien`.

## Lot 8 — « Groupes », dans l'annuaire (27 sept., journal) *(fait)*

Livré (`5768ae64`, `815062ae`) : vu en ligne, téléphone et poste — neuf
cartes de classe, sections par nature, G1 à G10 dans l'ordre.

**Se montre** : l'écran *Cohortes* quitte *Scolarité* pour les écrans
d'inscription (thème *L'annuaire*), sous le nom **Groupes** ; une carte
pliable par classe, et dans chacune « Groupes de colle », « Groupes de TP »,
« Groupes de simulation de l'oral ».

1. `components/sis/nomenclature.tsx` : l'écran (`id: "cohortes"`, droits
   inchangés) passe au thème `annuaire`, adresse `/sis/groupes` ; libellés
   « Groupes ».
2. `components/sis/cohortes.tsx` : une carte par classe (repliée), trois
   sections par nature ; un groupe qui croise deux classes paraît dans
   chacune. Vocabulaire de l'écran et de la modale : *groupe*.
3. Vu sur téléphone et sur poste.

### 8 bis — sections, formulaire commun (27 sept., journal) *(fait)*

Livré (`f731846b`, `7fae1571`), migration 0068 passée. Vu en ligne,
téléphone et poste : sections « Groupes de colle », « Groupes de TP », sept
cartes de classe sous la première ; formulaire officiel sans matière,
encadrants ni droits ; élèves des seules classes cochées, « Tous » coche
les 28 de MP1 et décoche tout.

4. *Groupes* : une section par nature (colle, TP, simulation), et dans
   chacune une carte pliable par classe.
5. **Le formulaire commun** (`components/sis/formulaire-cohorte.tsx`),
   mode `officielle` ou `professeur` : nature, série, nom, du/au, classes ;
   élèves des classes cochées, case « tous » ; en mode `professeur`
   seulement, matière, encadrants (champ « À »), droits.
6. Migration `0068` : `cohortes.matiere_id`. Lecture (`lib/sis/cohorte.ts`) :
   encadrants et droits facultatifs ; absents, gardés (correction) ou pris
   de la nature (création).

### 8 ter — l'import des groupes (27 sept., journal) *(fait)*

Livré (`92a15759`, `c84e036b`) : vu en ligne, téléphone et poste — la
modale d'abord, sans champ fichier ; « Continuer » amène le fichier, qui
part avec sa nature et son intitulé. Écriture éprouvée sur la base réelle,
en transaction annulée : série créée sous l'intitulé, changement de groupe
au réimport.

**Se montre** : dans *Groupes*, « Importer » ouvre une modale — intitulé,
type (colle, TP, simulation) —, puis le fichier, en cartes vérifiées ligne
à ligne comme l'import des inscriptions. Colonnes : ID, Nom, Prénom,
Classe, Groupe.

1. `lib/import/groupes.ts` : vérifier (élève par ID, ou nom et prénom dans
   la classe ; groupe conforme), puis écrire par `poserLeGroupe`.
2. `IMPORT_GROUPES` ; action `groupes` de `/api/sis/import`, sous le droit
   d'écriture de l'écran.
3. `cohortes.tsx` : le bouton et la modale en deux temps.
4. Vu sur téléphone et sur poste.
