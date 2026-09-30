# 0.22 — les colles : journal

## 25 sept. 2026 — ouverture, reprise de 0.06

**Question → réponse.** Sadik : le chantier des colles migre de `0.06` vers
`0.22`, et **le module se déplace vers le LMS**. Suite de la décision du
23 sept. (journal 0.06) : les colles vivent dans le LMS ; leurs évaluations,
en base, se lisent dans un écran du SIS. `0.06` garde son numéro et son
journal (un numéro ne se redistribue jamais).

**Le draft** est la copie du draft 0.06 tel que Sadik l'a laissé au
25 sept., y compris son paragraphe Typst non commité côté 0.06. Il nomme
encore `0.06` : un draft ne se réécrit pas.

**Aucun code à déplacer.** Aucune route, table, écran ni entrée de rail ne
porte les colles (relevé : `app`, `components`, `lib`, `db`, `locales`).
Seuls existent le test « `colle` n'est pas une nature » (`sis-natures`) et le
type `heureMurale`, qui nomme la colle parmi ses usages.

**Contradiction levée — la chaîne de composition.** Le journal 0.06 craignait
deux chaînes pour un besoin. Elle est unique et posée : le paquet Typst de
0.04 lot 9, généralisé le 22 sept. pour les planches de colles (`bandeau`,
`voix` ; une planche Matière / Colleur / Créneau / Salle composée sans
toucher `lib.typ`). Le draft lui confie handouts et comptes rendus.

**L'échantillon annoncé par le draft existe** : `~/Colloscope.xlsx`
(Sadik), 12 feuilles dont 5 actives — MPs-1, MPs-2, MP-1, MP-2, Eleves.
Relevé de lecture au journal 0.13 (24 sept.) ; l'import XLSX et le filtre
des feuilles actives (`lib/import/classeur.ts`) sont en place.

**Questions à Sadik, reprises de 0.06 (sans réponse)**

1. Les groupes de colle sont-ils les groupes de TP (`inscriptions.groupe_tp`) ?
2. Les colleurs extérieurs au centre ont-ils un compte ?
3. L'alternance hebdomadaire (maths/physique, français/anglais) est-elle une
   donnée du colloscope importé, ou une règle que l'application tient ?

Le plan attend leurs réponses, et la lecture du colloscope réel.

## 25 sept. 2026 — le groupe de colle, et le colloscope lu

**Question 1 → réponse (Sadik).** Le groupe de colle n'est pas le groupe de
TP : 2, 3 ou 4 élèves, selon l'effectif et le nombre de groupes, pair sauf
exception (30 → 10 × 3 ; 28 → 8 × 3 + 2 × 2 ; 33 → 10 groupes dont 3 de 4,
ou 12 dont 3 de 2). **Un groupe de TP est une réunion de groupes de colle.**
Une colle dure une heure. Chaque groupe passe deux colles par semaine : une
scientifique (maths / physique en MP), une de langue (français, et anglais ou
arabe), en alternance. Le colleur a un **créneau fixe** ; les groupes
tournent, **cycle = nombre de groupes**, pour que chaque élève d'une classe
passe autant de fois chez chaque colleur. Le colleur n'est pas forcément un
professeur de la classe.

**Question 3 → tranchée par les données.** L'alternance n'est pas une règle
à tenir à part : elle **découle de la rotation**. Les lignes d'une feuille
alternent maths / physique (et français / anglais-ou-TRAD) ; un groupe
avance d'une ligne par semaine, donc alterne de lui-même.

**Relevé — `~/Colloscope.xlsx`, lecture seule.** Feuilles actives MPs-1,
MPs-2, MP-1, MP-2 : colonnes `Matière | Colleur | Jour | Horaire | Salle |
Sem 1…Sem 20`, 16 lignes (8 créneaux scientifiques, 8 de langue), 8 groupes
par classe, 16 colles par semaine. Feuille `Eleves` : `CODE INSCRIPTION |
NOM | PRENOM | CLASSE | GROUPE DE COLLE | Emails` — 104 élèves, groupes de
3 et 4 (MP-1 : 6 × 3 + 2 × 4), **aucun email**. La clé de rapprochement est
le code d'inscription (0.13, `personnes.code_inscription`). Colleurs en
texte libre (`M. TAIBI`, `MME. BENKIRANE`, une coquille `M, KANTARA`), à
rapprocher des comptes ; un même colleur sert plusieurs classes. Salles en
texte libre (`MP*1`, `CFC 2`, `Salle 8`). La langue « arabe » se nomme
`TRAD& Culture`.

**Contradiction — deux écarts à la rotation décrite.**
1. **Semaine 7** : sur les quatre feuilles, elle reprend la semaine 4, puis
   la semaine 8 reprend le pas après la semaine 6. Chaque groupe y a
   toujours une colle scientifique et une de langue.
2. **20 semaines pour un cycle de 8** : 2,5 cycles. Sur l'année, l'égalité
   « autant de colles chez chaque colleur » ne tient pas exactement.

**Questions à Sadik**

2. *(reprise)* Les colleurs extérieurs au centre ont-ils un compte ?
4. La semaine 7 est-elle voulue (rattrapage, semaine particulière), et
   l'application doit-elle savoir l'écrire ?
5. Les 20 semaines : l'année s'arrête-t-elle au milieu d'un cycle, ou le
   colloscope se refait-il au second semestre ?

**Question 2 → réponse (Sadik).** Les colleurs extérieurs s'inscrivent comme
`tutor`. Ils n'ont la charge d'aucune classe, donc aucun profil de
publication LMS. Déjà vrai dans le code : `poserLArborescence` ne crée un
dossier de professeur que pour qui a une affectation de l'année, et
`acteurDe` ne lui donne ni cours ni espace. Leur lien aux élèves passe donc
par le colloscope seul — c'est lui qui devra leur ouvrir la portée des
groupes qu'ils interrogent (règle de portée 0.04 : lien à la classe).

**Question 5 → réponse (Sadik).** Le colloscope est une **table logique** :
des créneaux, des colonnes d'en-tête libre (`Sem 1`, `Sem 2`…), aucune date.
Un seul cycle suffit ; les 20 colonnes du fichier ne signifient rien. Les
dates viennent du calendrier de l'année : les colles ont **une date de début
et une date de fin** à elles (pas la première ni la dernière semaine de
l'année), et un script range les colonnes sur les semaines réelles en
**sautant les vacances de l'Agenda**.

**Question 4 → sans objet.** Dans une table logique, la semaine 7 du fichier
est une colonne comme une autre : les colonnes se lisent dans l'ordre, telles
qu'écrites. Rien à savoir de plus.

**Relevé — l'Agenda porte déjà ce qu'il faut.** Vacances : `periodes`,
`type = 'vacance'`, rattachables à des classes (`periodes_classes`). La
fenêtre des colles peut être une période de même forme — un type de plus,
attaché aux classes : les classes de deuxième année peuvent s'arrêter plus
tôt.

**Relevé — azprose (`src/colles/`, lu pour les règles).** Mêmes choix, déjà
éprouvés : semaines de colle numérotées sans trou, vacances exclues, la
rotation reprend où elle s'était arrêtée et recommence à la première colonne
au bout du cycle (`colloscope.ts`, `weeks.ts`) ; rubriques d'évaluation par
matière avec un barème, **note = somme, calculée, jamais stockée**
(`rubrics.ts`) ; un programme de la semaine par colleur ; décaler et ajourner
corrigent le colloscope, un ré-import régénère les séances mais **garde les
rattrapages** (`docs/user/colles.md`). Le colleur y est reconnu par son nom
libre (« Nom de colleur ») — ici, par son compte.

## 25 sept. 2026 — la logistique répartie selon qui en a la charge

**Question → réponse (Sadik se ravise).** `superStaff` n'écrit pas dans le
LMS : ce qui relève de lui reste dans le SIS.
- colloscope → SIS › *Le temps* (calendrier d'un genre particulier) ;
- grille de notation des colles (décision administrative) et **Barèmes**
  (aujourd'hui dans *Scolarité*) → une section SIS **Paramètres**, à créer
  (aucune n'existe : `THEMES` = annuaire, temps, scolarite, moi) ;
- déroulé (planches → rapports) → LMS, travail du professeur ;
- évaluations en base ; la fiche de l'élève (`fiche.tsx`, bloc des notes de
  `lib/sis/suivi.ts`) gagne une grille des colles à côté de celle des DS.
Tranche l'ancien § 9.1 (rubriques : décision administrative, pour l'année).

**Contradiction — le draft et Typst.** Le draft stockait les planches en
image ; Sadik confie désormais à Typst les **planches d'énoncés**, puis les
rapports. La saisie des énoncés devient une question (plan § 9.2).

**Contradiction — l'envoi.** Tout courrier du SIS et du LMS part au nom de
l'acteur (`expedierCourrier(creds…)` : invitation, rappel d'appel, avis LMS,
annonces). Le rapport part « par email du centre » sur un geste du colleur :
aucun chemin n'existe. À mesurer sur Stalwart 0.16.19 (envoi sous une
adresse du centre sans accès à sa boîte) avant le lot 7.

## 25 sept. 2026 — la logistique répartie selon qui en a la charge

**Question → réponse (Sadik se ravise).** `superStaff` n'écrit pas dans le
LMS : ce qui relève de lui reste dans le SIS.
- colloscope → SIS › *Le temps* (calendrier d'un genre particulier) ;
- grille de notation des colles (décision administrative) et **Barèmes**
  (aujourd'hui dans *Scolarité*) → une section SIS **Paramètres**, à créer
  (aucune n'existe : `THEMES` = annuaire, temps, scolarite, moi) ;
- déroulé (planches → rapports) → LMS, travail du professeur ;
- évaluations en base ; la fiche de l'élève (`fiche.tsx`, bloc des notes de
  `lib/sis/suivi.ts`) gagne une grille des colles à côté de celle des DS.
Tranche l'ancien § 9.1 (rubriques : décision administrative, pour l'année).

**Contradiction — le draft et Typst.** Le draft stockait les planches en
image ; Sadik confie désormais à Typst les **planches d'énoncés**, puis les
rapports. La saisie des énoncés devient une question (plan § 9.1).

**Chemin écarté — « l'email du centre » lu comme une adresse commune.** J'ai
compris un expéditeur partagé (`colles@`…) et prévu une mesure Stalwart
d'envoi sous une autre adresse. Sadik : « email du centre » = les adresses
Stalwart `@mpstar.ma` de chacun ; **le colleur envoie de sa propre
adresse**. Le chemin existe : `expedierCourrier(creds…)`, au nom de
l'acteur, comme les avis et annonces du LMS. Aucune mesure à faire.

## 25 sept. 2026 — les six arbitrages

**Questions § 9 → réponses (Sadik).**
1. *Énoncés* : les professeurs ignorent Typst. Choix **par planche** : PDF ou
   image déposés ; éditeur riche (tiptap + KaTeX) ; Markdown pour les
   habitués de LaTeX. Le formulaire génère le squelette Typst avec les
   métadonnées de la séance. Appui : `components/email/rich-text-editor.tsx`
   a déjà `@tiptap/extension-mathematics` + `katex`. À mesurer au lot 5 :
   le passage éditeur → Typst et Markdown/LaTeX → Typst (conversion côté
   serveur, ou paquet Typst d'interprétation, à éprouver sur la version
   posée).
2. *Bulletin* : les colles n'y entrent pas. Écran SIS *Colles* = *Moyennes*
   avec les notes de colle pour source ; le staff crée un devoir « Colles »,
   coefficient propre, parmi les DS.
3. *Exceptions* : staff seul (prévenir des élèves hors du contact du
   colleur) ; le colleur demande de vive voix ou par la messagerie.
4. *Calendrier* : oui, colleur et élève.
5. *Professeurs de la classe* : oui, suivi presque en temps réel — la
   grille des colles sur la fiche, ouverte par le lien `enseigne`.
6. *Groupes* : formés par le staff, pas par le système (homogénéité de
   niveau, surtout en langue) ; l'import prend la feuille `Eleves` telle
   quelle, aucune vérification TP / colle.

## 25 sept. 2026 — Markdown → Typst, mesuré

**Relevé — Typst 0.15.1, scratchpad `md-typst/`.** `@preview/cmarker:0.1.10`
(CommonMark → Typst, plugin WASM, `compiler: 0.15.0`) +
`@preview/mitex:0.2.7` (LaTeX math → Typst, WASM) :
`#cmarker.render(read("enonces.md"), math: mitex)`. Rendu vérifié à l'image :
`$…$` en ligne, `$$…$$` en display (`\frac`, `\int`, `\lim`, `\mathrm`),
gras, italique, liste, code. **Hors ligne** : paquets recopiés sous
`TYPST_PACKAGE_PATH/preview/<nom>/<version>`, cache pointé sur un chemin
absent — compile, 0,25 s. Taille : 376 Ko + 396 Ko. La règle de `lib/sis/
typst.ts` (`@preview` refusé en ligne) tient : on les **vend dans le
dépôt**, épinglés, comme `@local/azcpge`.

**Conséquence — une seule chaîne pour l'éditeur et le Markdown.** L'éditeur
(tiptap, `extension-mathematics`) produit des nœuds de formule LaTeX :
sérialisé en Markdown (`$…$` / `$$…$$`), il passe par la même chaîne. Aucun
sérialiseur Markdown dans les dépendances : parcours du JSON tiptap, à
écrire (lot 5). PDF / image : `#image(...)` dans le squelette, sans
conversion.

## 25 sept. 2026 — lot 1, les paquets Typst

**Question → réponse (Sadik).** Standardiser l'entrée des paquets Typst,
au-delà de `cmarker` et `mitex`. Devient le lot 1 ; les lots du plan sont
**renumérotés +1** (« lot 5 » plus haut dans ce journal = lot 6, planche).

**Contradiction — l'ancienne règle du LISEZMOI.** Elle disait de recopier un
paquet `@preview` sous `local/`. Renommé `@local`, un paquet qui importe un
autre `@preview` casse. Mesuré : `TYPST_PACKAGE_PATH/<espace>/<nom>/<ver>`
est cherché pour **tout** espace de noms, avant le cache ; cache absent →
aucun appel réseau. Règle nouvelle : `paquets/preview/…` sous le nom
d'origine, verrou `paquets/verrou.json` (source, sha256, licence,
compilateur), script `scripts/paquets-typst.mjs ajouter|verifier`, test
`lib/__tests__/typst-paquets.test.ts`.

**Relevé.** Récursion éprouvée : `cetz:0.5.2` entraîne `oxifmt:1.0.0`
(tous deux retirés ensuite). `mitex` ne déclare pas de `compiler`. Licences :
cmarker MIT, mitex Apache-2.0.

**Relevé — dans l'image en ligne** (bascule du 25 sept., 22 h 15) :
`/app/typst/paquets/{local,preview,verrou.json}` ; sous `nextjs`, cache
`/app/typst/cache-interdit`, une source Markdown + LaTeX
(`cmarker.render(…, math: mitex)`) passée sur l'entrée standard compose un
PDF de 12,9 Ko. Aucun appel réseau possible, aucun échec.

**Relevé — dans l'image, après bascule (`44abaeab`).** Sous `nextjs`, cache
absent : `@preview/cmarker` + `@preview/mitex` + `@local/azcpge`, source sur
l'entrée standard → PDF de 12 964 o. Paquet non recopié
(`@preview/cetz:0.5.2`) : Typst **télécharge** l'archive (213,8 Kio), puis
échoue — « failed to create temporary package directory: Permission
denied » (`/app/typst` à `root`), code 1. Le second verrou tient par
l'absence d'écriture, pas par l'absence de réseau : le test du dépôt reste
le premier garde-fou.

## 25 sept. 2026 — l'éditeur des planches

**Question → réponse (Sadik).** tiptap est un éditeur riche : il rend le
HTML sur place et ne garde pas le texte tapé. Pour le Markdown, un éditeur
de texte pur : **CodeMirror 6** (absent des dépendances ; chargé sur l'écran
des planches seul). Sadik ajoute un mode **Typst direct** dans ce même
éditeur, la conversion désactivée. Aperçu unique : la composition Typst
(≈ 0,25 s), pas un rendu Markdown + KaTeX qui divergerait de `mitex`.

**Contradiction — `composer()` n'a pas de racine.** `lib/sis/typst.ts`
lance `typst compile - -` sans `--root` : la racine est le dossier courant,
`/app` dans l'image (`data/` y porte les volumes de réglages). Mesuré au
poste : cwd `/etc`, `#read("/hostname")` compile (code 0) ; `..` est
toujours refusé (« would escape the project root ») ; `--root <vide>` rend
`file not found`. Sans effet aujourd'hui (sources écrites par le code seul).
Condition du lot 6, avant le Typst direct : `--root` sur un dossier vide
par composition, images de la planche seules dedans, délai déjà borné
(`TYPST_DELAI_MS`). Vérifier alors que le bulletin ne lit rien hors
paquets.

## 26 sept. 2026 — le Typst direct abandonné

**Chemin écarté — le mode Typst direct (Sadik).** La conversion du Markdown
suffit pour l'instant. Retiré du plan. La contradiction `composer()` sans
`--root` (entrée précédente) n'est plus une condition du lot 6 ; elle reste
vraie et vaut d'être fermée le jour où une source viendra d'un utilisateur.

**Relevé — cmarker exécute du Typst par défaut.** `raw-typst: true` par
défaut : `<!--raw-typst … -->` dans le Markdown est évalué (mesuré :
`#panic(str(read("/package.json").len()))` est exécuté ; `read` y est
confiné à la racine du paquet, le reste du langage est libre, boucle
comprise). Avec `raw-typst: false` : rien n'est évalué (code 0). **Règle du
lot 6 : `cmarker.render(…, raw-typst: false)`**, et `html` laissé au
défaut. Les images Markdown ne lisent rien sans `scope: (image: …)`
explicite (README cmarker) : la planche insère ses images elle-même.

## 26 sept. 2026 — `lots.md`

**Question → réponse (Sadik).** Des lots assez détaillés, règles du dépôt
comprises, pour qu'un modèle sans la conversation les exécute. `plan.md`
reste lisible par Sadik (prd/README, deux registres) ; l'exécution va dans
`lots.md`, nouveau fichier facultatif ajouté au tableau de `prd/README.md`.

**Contradiction — le Calendrier personnel.** Réponse 4 : les colles dans le
calendrier du colleur et de l'élève. `lib/sis/poussee-calendrier.ts` pose
qu'aucune poussée n'écrit dans un calendrier personnel (une copie par
personne) et vise le calendrier du groupe de la classe ; un groupe de colle
n'est pas un groupe Stalwart. Pistes au lot 4 (`lots.md`) : événement avec
participants (iTIP), ou calendrier « Colles » par classe. Non tranché :
à mesurer, puis à présenter à Sadik.

## 26 sept. 2026 — lot 2, un `tutor` sans affectation est lu `eleve`

**Contradiction — le colleur extérieur et le palier base des rôles.** Le plan
(§ 1, § 7) fait du colleur extérieur un `tutor` sans classe. Or un compte qui
n'a pas `sysAccountGet` voit son rôle **deviné par le SIS** :
`lib/sis/roles.ts`, `estTuteur()` rend `tutor` s'il a une affectation, sinon
`eleve`. Mesuré en ligne (jetable `epreuve-022-colleur`, `roleIds: {h}`) :
`/api/sis/session` → `roles: ["eleve"]`. Un colleur extérieur recevrait donc
les écrans d'un élève et pas la grille des colles. À lever au lot 5 : la
personne qui tient un créneau du colloscope de l'année est `tutor` au même
titre que celle qui a une affectation. Rien ne change au lot 2.

**Relevé — l'écran vu, droits simulés.** Aucun jetable ne peut être
`superStaff` (journal 0.13.2). L'écran a été vu en ligne, téléphone et poste,
avec un jetable dont les réponses `/api/sis/session` et
`/api/sis/grille-colles` étaient interceptées dans le navigateur : débord
horizontal nul des deux côtés. L'écriture réelle reste à voir par Sadik,
sous son compte de direction.

## 26 sept. 2026 — « Paramètres », ce sont les Réglages du site

**Chemin écarté — une section *Paramètres* dans la barre du SIS.** Livrée en
`b878189f` : Barèmes et Grille des colles rangés dans une section nouvelle de
la barre latérale. Sadik ne la trouvait pas, et pour cause : « Paramètres »
désignait pour lui **les Réglages du site**, ceux du menu de l'utilisateur.

**Question → réponse (Sadik).** Où, dans les Réglages ? Dans l'onglet
**SIS** existant (`/settings/sis`), qui porte déjà le délai de justification
et le fuseau — des règles du centre, lues par tous, écrites par la direction.
Deux sections de plus, plutôt qu'un onglet par sujet. Le permalien
`/sis/baremes` disparaît avec l'écran.

## 26 sept. 2026 — le SIS, un groupe des Réglages

**Question → réponse (Sadik).** L'onglet unique « SIS — le centre » ne suffit
pas : le SIS mérite dans les Réglages au moins la place du Courrier — un
groupe à la racine, intitulé « SIS » (ou « Scolarité »), subdivisé par thème.
*Barèmes* devient un onglet qui porte deux sections : l'ancien *Barèmes*,
renommé **Coefficients des matières**, et la **Grille des colles**. Le LMS
aura son onglet, qui peut rester sous *Applications*.

**Tranché sans question.** Intitulé du groupe : « SIS », le nom du module dans
le rail — « Scolarité » est déjà un thème de la barre du SIS. Trois onglets :
*Le centre* (fuseau), *Absences* (délai), *Barèmes*.

## 26 sept. 2026 — lot 3, le groupe de colle est un champ de l'inscription

**Question → réponse (Sadik).** Le groupe de colle quitte le module : il se
loge dans l'inscription de l'élève, comme le groupe de TP — un champ de plus,
intitulé « Groupe de colle ». La base en ligne se complète par la **mise à
jour** de l'import des élèves, depuis un tableau `ID | NOM | PRENOM | Groupe de
Colle`. Les tables `colles_groupes` et `colles_groupes_eleves` prévues par
`lots.md` n'existeront pas ; le colloscope ne lit plus la feuille `Eleves`,
et sa rotation désigne un groupe par son nom (`G1`…) dans la classe de la
feuille.

**Relevé — `~/Colloscope.xlsx`.** Les groupes s'écrivent `G1`…`G8`, à
l'identique dans la feuille `Eleves` (en-tête `GROUPE DE COLLES`, au pluriel)
et dans les cellules de rotation. Un nom de groupe n'a de sens que dans sa
classe : `G2` de MPs-1 n'est pas `G2` de MP-1.

**Contradiction — l'import des élèves exige `CLASSE`.** La colonne est
obligatoire (0.13.2) : le tableau de Sadik, sans elle, s'arrêterait à
l'en-tête. Elle devient facultative à l'en-tête ; une personne **nouvelle**
sans classe reste en erreur, ligne par ligne, comme avant.

**Contradiction — le colloscope de référence est celui de l'an dernier.**
Lecture seule, base en ligne : aucun des 104 codes de la feuille `Eleves`
n'y est (`INS-CPGEA00023…/2025` dans le classeur, `INS-CPGEA00028…` en
base, 192 codes posés sur 194 élèves). Les feuilles nomment `MPs-1`, `MPs-2`,
`MP-1`, `MP-2` ; les classes de 2026-2027 sont `MPSI1`…`MPSI4`, `MP1`, `MP2`,
`MP*`, `ECS1`, `ECS2`. La forme du fichier vaut toujours ; ses données ne
peuvent éprouver ni le rapprochement des élèves ni celui des classes.
L'import du colloscope attendra un colloscope de l'année, ou un extrait.

## 26 sept. 2026 — les groupes de colle de l'année posés

**Relevé — les listes de Sadik (`LISTE_COLLOSCOPE_MP_26-27.pdf`,
`…_MPSI_26-27.pdf`).** `ORD | NOM | PRÉNOM | Classe | GROUPE DE COLLES`, sans
code. Rapprochement par le nom parmi les inscrits de 2026-2027 (Sadik :
aucun homonyme) : 175 lignes sur 176, aucune ambiguïté. Les classes du PDF ne
portent pas leur nom de la base — `Classe 1/2/3` (MP) = `MP*`, `MP1`, `MP2` ;
`MPSI 1…4` = `MPSI1…4` — correspondance établie par les élèves eux-mêmes, une
classe du PDF vers une seule de la base. MP : 10 groupes par classe ; MPSI :
8. ECS1 et ECS2 n'ont pas de liste.

Écrit par l'import des élèves en mise à jour, sous la session de
bakal.najia@ (`superStaff`) : vérification d'abord (175 `maj`, seul le
groupe change, aucune erreur), puis enregistrement — trace `eleves :
175/175`.

**Contradiction — un élève de la liste n'est pas en base.** Omar
BEN-SLIMANE, MPSI 2, G2 : aucune personne de ce nom ; MPSI2 compte 21
inscrits, la liste 22. Non créé : une inscription relève de Sadik.

## 26 sept. 2026 — les colloscopes de l'année lus

**Relevé — `~/colloscopes/` (deux PDF, extensions `.mp`/`.mpsi` ; MPSI
produit par Excel).** Une feuille par filière, un bloc par classe. Nouvelle
forme : **une ligne porte deux ou trois créneaux** — un scientifique (maths ou
physique), un de langue (français, anglais, *Traduction et Culture Arabe*),
parfois **chimie** — qui partagent la même suite de groupes sur le cycle
(10 colonnes en MP, 8 en MPSI). Chaque créneau : matière, colleur, jour,
classe (MP seulement), horaire de début (`12h00`), salle. **`A DEF`** marque
ce qui n'est pas encore fixé — jour, heure, salle, et même le colleur.
La chimie n'apparaît que sur deux lignes par classe : chaque groupe y passe
deux fois par cycle. Aucune ambiguïté de groupe : `G1`…`G10` (MP), `G1`…`G8`
(MPSI), les noms posés dans les inscriptions.

**Conséquence sur le modèle.** Recopier la rotation sur chaque créneau
d'une ligne dupliquerait une donnée ; le colloscope se range donc en
**lignes** (la rotation) qui portent leurs **créneaux**.

**Relevé — colleurs.** 23 noms écrits, tous rapprochés d'un compte
`enseignant` ; deux coquilles à confirmer : `M. HMAIRO` → HMAIROU
Abdellatif, `MME. TIGHOUART` → TIGHIOUART Aicha. `M.HRITINE` sans espace,
`MME KHADIRI` sans point.

**Chemin écarté — lire les dates d'en-tête.** Elles sont en texte pivoté
dans des cellules fusionnées : rattachées aux colonnes par leur position,
elles donnent 4 dates à une colonne et 1 à une autre. Le plan les calcule ;
elles servent seulement de témoin.

**Contradiction — semaines de colle et vacances de l'Agenda.**
MP : 20 semaines du 7 sept. au 15 févr. ; MPSI : 32 du 7 sept. au 14 juin.
Lundis sautés par le colloscope : 12 oct., 16 nov., 7 déc., 25 janv. (les
deux), et en MPSI 22 févr., 1ᵉʳ et 8 mars, 22 mars, 10 mai. L'Agenda porte
en vacances 19 oct., 7 déc., 25 janv. (les deux), 22 mars, 10 mai, 5 juil.
(MPSI). Écarts : le colloscope **met des colles la semaine du 19 oct.**
que l'Agenda donne en vacances, et saute celle du 12 oct. ; il saute le
16 nov. et, en MPSI, trois semaines de février-mars que l'Agenda ne connaît
pas. Pour le lot 4.

**Contradiction — la chimie n'a pas de grille.** La grille de l'année
(lot 2) couvre cinq matières ; la chimie devient une matière de colle.

**Questions → réponses (Sadik).** L'import du colloscope lit **le classeur
Excel** d'où sortent les PDF, par le chemin commun (0.13) — pas le PDF. La
chimie se note sur **la grille de la physique** : recopiée (six rubriques,
sur 20), trace `exploitation`, modifiable dans Paramètres › SIS › Barèmes.

## 26 sept. 2026 — les lots 3 et 4 tranchés

**Questions → réponses (Sadik).**
- Les colleurs rapprochés sont les bons, y compris `HMAIRO` → HMAIROU et
  `TIGHOUART` → TIGHIOUART.
- **La civilité ne se garde nulle part**, ni en base ni à l'écran.
- **Conflit colloscope / Agenda : l'Agenda fait foi.** Le staff corrigera.
- **Une colle un jour férié se rattrape**, par le staff ; c'est courant.
- **Le rattrapage est un événement *Colle* de l'Agenda**, attaché à une
  classe **et à un ou plusieurs groupes de colle** — là où les autres
  événements ne portent que des classes. Il se **publie** comme un DS, et
  publié il entre dans le flux des colles.

**Contradiction levée — « `colle` n'est pas une nature ».** AGENTS.md dit
que la colle n'est pas une séance, et le test `sis-natures` le tient. Le
rattrapage devient une nature de *période* de l'Agenda : la décision est de
Sadik. La colle reste hors des séances (aucune n'en descend) ; le test change
de sens, il ne disparaît pas.

**Tranché sans question.**
- La fenêtre des colles se nomme `colloscope` dans l'Agenda : `colles` et
  `colle` côte à côte se confondraient.
- Une semaine n'est retirée que si des vacances en couvrent tous les jours
  ouvrés ; un férié posé en vacances d'un jour laisse la semaine compter et
  rend la colle de ce jour « à rattraper ».
- Les exceptions `décalée` / `ajournée` / `annulée` de `lots.md` tombent : le
  rattrapage les couvre.

**Relevé — les classeurs.** `~/colloscopes/` ne contient toujours que les
deux PDF, renommés `.pdf` : l'import du lot 3 attend les `.xlsx`.

**Tranché sans question — corriger un rattrapage publié le dépublie.** Les
élèves ont reçu un jour, une heure, une salle ; garder la publication après
correction laisserait l'ancien avis faire foi. Le staff republie, et
l'avis repart. L'avis part avant l'écriture de la publication : s'il échoue,
rien n'est publié.

## 26 sept. 2026 — le colloscope importé

**Question → réponse (Sadik).** Pas de classeur Excel du colloscope : les
reconstituer depuis les PDF, puis suivre le chemin d'exploitation.

**Relevé — les classeurs reconstitués** (`~/colloscopes/colloscope_mp.xlsx`,
`colloscope_mpsi.xlsx`, hors dépôt : ils portent des noms). Une feuille par
classe, trois lignes de titre, la ligne d'en-tête `Sem k` puis les paquets
`Matière | Nom Colleur | Jour | [Classe |] Horaire | Salle`. Contrôlés sous
pandas : chaque colonne de semaine porte chaque groupe une fois, chaque ligne
est un décalage régulier. **Ce ne sont pas les originaux** : les en-têtes de
semaine sont des `Sem k` (le PDF porte des dates illisibles), et la feuille
MP* s'appelle `MP étoile` — Excel refuse `*` dans un nom de feuille ; la
classe se lit alors dans la colonne `Classe`.

**Relevé — l'import, par l'écran, sous bakal.najia@ (accord de Sadik).**
Vérification : 7 feuilles prêtes sur 7, 20 colleurs exacts, 2 à vérifier
(`HMAIRO`, `TIGHOUART`, confirmés par Sadik), enregistrés ; au second
classeur, 8 colleurs **retenus** du premier. En base : 7 colloscopes, 135
créneaux, 3 sans colleur (`A DEF` en MP), 22 correspondances retenues, deux
traces à son nom.

## 27 sept. 2026 — le colloscope se corrige, s'intègre, se publie

**Question → réponse (Sadik).** L'écran *Colloscope* est en lecture seule :
toute correction repasse par l'import. Il gagne une modale d'édition par
ligne, et, par classe, **Intégrer** et **Publier**, sur le modèle de
l'Agenda.
- **Intégrer** met à jour l'emploi du temps de la classe : une ligne qui
  change de créneau retire l'ancien de l'emploi du temps, pas seulement
  ajoute le nouveau. Le Calendrier suit par le *Publier* de l'emploi du
  temps : l'utilisateur agit en cascade.
- **La colle est une séance** de nature `colle`, **appel fait par le
  colleur**.
- **Publier** ouvre le flux des colles de la classe **et prévient** colleurs
  et élèves, comme un rattrapage : corriger une ligne dépublie la classe,
  republier renvoie l'avis.
- **L'import n'écrit que le colloscope** ; l'emploi du temps ne bouge qu'à
  Intégrer.

**Contradiction levée — « la colle n'est pas une séance ».** La phrase
d'`AGENTS.md` notait une séparation de mise en œuvre (le colloscope tenu à
part des emplois du temps), pas une différence de sens : une colle est une
séance d'un genre particulier, colleur et lieu fixes, élèves qui tournent.
`AGENTS.md` corrigé. Tombent avec elle : « aucune séance n'en descend »
(lot 4, `natures.ts`) et la contradiction du Calendrier personnel (lot 4,
item 5) pour les colles intégrées, qui vont au calendrier **de la classe**
par la poussée existante.

**Contradiction — la séance ne sait pas porter une colle.** `seances` a deux
origines (règle, période), un professeur **déduit** de l'affectation classe
+ matière, et `groupe_id` y est le groupe de **TP** (`G1`/`G2`), que la
feuille d'appel filtre. Une colle y afficherait le professeur de la classe,
lui enverrait le rappel d'appel, et son `G3` serait lu comme un groupe de
TP. D'où, sur la séance : le créneau d'origine, le colleur **nommé**, le
groupe de colle dans sa propre colonne.

## 27 sept. 2026 — lot 3.1, ce que l'exécution a trouvé

**Contradiction — l'avis n'a qu'un destinataire.** `lots.md` (3.1, item 6)
met les colleurs en destinataires ; `expedierCourrier` n'en prend qu'un.
L'avis part au staff qui publie, colleurs et élèves en copie cachée : aucun
ne lit l'adresse des autres, comme pour le rattrapage.

**Contradiction — un colleur sans affectation ne voit pas ses colles.**
L'emploi du temps « mes séances » ne s'ouvre qu'à qui enseigne
(`portee.enseigne`) : un colleur extérieur n'a ni classe ni « moi ». Même
cause que le rôle deviné `eleve` (26 sept.) : au lot 5, avec le lien
« interroge », qui lui ouvre aussi la feuille d'appel.

**Tranché sans question.**
- Dans l'emploi du temps, un élève ne voit que les colles **de son groupe** ;
  le professeur et le staff, toutes celles de la classe. Le Calendrier de la
  classe, lui, les porte toutes : le titre nomme groupe et colleur.
- Publier exige un colloscope intégré **et à jour** : l'avis doit dire ce
  que l'emploi du temps porte.
- Une colle dont l'appel est fait ne se réécrit jamais ; qu'elle ne soit
  plus demandée la détache, comme une séance de période.

**Relevé — Intégrer, éprouvé sur la base réelle** (transaction annulée,
fenêtre provisoire 7 sept. → 15 févr. pour MP1) : 387 colles posées pour 19
créneaux placés ; rejouée, 0 écriture ; un créneau changé de jour, 20
retirées et 20 posées, l'ancien jour disparu ; retrait, 387. Aucune fenêtre
*Colloscope* n'est encore posée dans l'Agenda : Intégrer le dira
(`fenetre_absente`) tant que le staff ne l'aura pas fait.

## 27 sept. 2026 — les périodes de colle, par niveau

**Contradiction — aucune période *Colloscope* en base.** Intégrer refusait
(`fenetre_absente`) : la nature existe (lot 4), personne ne l'a posée.

**Relevé — les semaines de concentration.** L'Agenda porte, par filière,
des semaines de concentration (16 nov., 22 févr., 14 juin en MPSI). Ce sont
les semaines que le colloscope du staff sautait sans que l'Agenda les donne
en vacances (entrée du 26 sept.) : les retirer aussi donne à MP exactement
ses 20 semaines (7 sept. → 15 févr.), à MPSI 33 pour 32.

**Chemin écarté — déduire les bornes de l'Agenda** (début de l'année, fin à
la dernière concentration). Les colles peuvent commencer quelques semaines
après les cours et finir avant eux (Sadik) : les bornes se posent.

**Questions → réponses (Sadik).**
- Les **concentrations sont sans colle**, comme les vacances.
- Dans *Colloscope*, **par niveau** (`classes.niveau` : MP, MPSI), hors des
  classes : le premier jour de la première semaine et le dernier jour de la
  dernière semaine de colle. Cette année : dès la deuxième semaine, jusqu'à
  l'arrêt des cours, différent en MP et en MPSI.
- Les **périodes de colle se calculent** — les semaines entre les bornes,
  vacances et concentrations retirées, un bloc par intervalle — et
  s'écrivent dans l'Agenda (nature `colloscope`, classes du niveau) par un
  **Publier du niveau**, à côté des dates. Ce sont les mêmes lignes en base :
  publiées, elles se corrigent dans *Colloscope* comme dans l'Agenda, et
  **les périodes font foi** ; les deux dates se lisent alors comme début de
  la première et fin de la dernière. Republier recalcule, après
  confirmation si l'Agenda les a retouchées.
- Intégrer se synchronise sur ces périodes, d'où qu'elles aient été
  corrigées. **Le Publier d'une classe intègre d'abord**, comme dans
  l'Agenda.

## 27 sept. 2026 — « Ma semaine », dans *Le temps*

**Question → réponse (Sadik).** Une entrée *Ma semaine* dans *Le temps*,
pour les professeurs : ce qu'ils assurent la semaine courante — cours,
préparations, colles, DS éventuels. Leur agenda à eux, pas celui de leur
classe : une projection de l'emploi du temps et de l'Agenda, réduite à la
semaine et à ce qui les concerne directement.

**Contradiction — deux « Ma semaine ».** Le plan (§ 5.1, lot 6) met *Ma
semaine* du colleur dans le LMS (*Mes colles*). Celle du SIS résume tout ce
que le professeur assure, colles comprises ; *Mes colles* garde ce qui est
propre au déroulé — planches, évaluations, rapports.

**Tranché sans question.** Ce qui concerne directement le professeur :
- les séances qu'il tient (son affectation), qu'il remplace, ou qu'il colle ;
- dans l'Agenda, **non descendus** en séances : un DS de sa matière dans
  l'une de ses classes, le conseil de l'une de ses classes, un rattrapage
  **publié** dont il est le colleur.
Un événement déjà descendu ne se compte qu'une fois. Vacances, trimestres,
concentrations ne sont pas des interventions.

## 27 sept. 2026 — un dimanche en tête de période

**Contradiction — la rotation de MP\* décalée d'une semaine.** Les bornes
posées en ligne commencent le 6 sept., un dimanche. Le calcul comptait la
semaine du 31 août — dont seul ce dimanche tombait dans la période — comme
colonne 1 : aucune colle n'y avait lieu, et la semaine du 7 sept. jouait la
colonne 2. MP\* était intégré et publié ainsi (703 colles). Règle corrigée :
une semaine n'est dans une période que par ses jours ouvrés, lundi à
samedi. MP\* est à republier (niveau, puis classe) pour que ses colles
reprennent la bonne colonne.

**Question (Sadik) — les bornes MP et MPSI.** Posées : MP jusqu'au 26 juin,
MPSI jusqu'au 9 avril. Or MP s'arrête plus tôt que MPSI (plan § 3) : les
deux dates de fin semblent échangées.

**Réponses (Sadik).**
- Les saisies se trompent : le code ramène les bornes posées au **premier
  lundi** à partir du début et au **dernier samedi** jusqu'à la fin. Les
  dates saisies restent en base telles qu'écrites ; c'est le calcul qui
  tranche, pas une correction des données.
- Les dates de fin MP et MPSI étaient bien échangées : erreur ponctuelle,
  corrigée en base (MP : 9 avril, MPSI : 26 juin), rien dans le code.

## 27 sept. 2026 — lot 4, ce qui restait

**Question → réponse (Sadik) — le Calendrier du colleur.** Les colles vont
au calendrier de la classe (Publier de l'emploi du temps) ; un colleur hors
du groupe de la classe ne les y voit pas. **Rien de plus** : *Ma semaine*
lui suffit (et *Mes colles* au lot 6). La Contradiction du lot 4, item 5,
est close : pas de calendrier personnel, pas d'invitation iTIP.

**Tranché sans question.**
- **Un rattrapage publié descend en séances `colle`**, une par groupe : la
  colle est une séance, et c'est ainsi qu'il gagne l'emploi du temps, la
  feuille d'appel de son groupe, le Calendrier de la classe et *Ma
  semaine* — un seul groupe par séance, comme les colles du colloscope.
  Dépublier, corriger ou retirer le rattrapage retire ses séances (celles
  dont l'appel est fait restent, détachées).
- **Les colles datées, dans *Colloscope*** : pour la classe regardée, une
  semaine choisie, colle par colle ; et la liste de l'année des colles qui
  tombent un jour de vacances — **à rattraper**. Un rattrapage posé ne les
  efface pas : rien ne relie aujourd'hui un rattrapage à la colle qu'il
  remplace, et le staff lit les deux listes.

## 29 sept. 2026 — concours blancs et jours fériés

**Question → réponse (Sadik).**
- Pendant un concours blanc, les colles sont **déprogrammées** : le concours
  porte ses propres épreuves (écrites, parfois orales), programmées entières
  dans l'Agenda. **Toute semaine touchée par un concours saute**, samedi
  compris, et la rotation reprend la semaine suivante, comme après des
  vacances (écarté : ne retirer que les jours du concours, la semaine
  comptant dans la rotation).
- Un **jour férié d'un ou deux jours** n'annule pas les colles de sa semaine :
  il n'entre pas dans le calcul des périodes ; les colles tombées ce jour-là
  se reprogramment en rattrapages.

**Contradiction — ajouter « concours » à la liste ne retirait rien.** Une
semaine n'était retirée que si l'exclusion couvrait ses six jours ouvrés ;
les concours blancs vont du lundi au vendredi. D'où `retraitsDeColle` : une
vacance ou une concentration retire les semaines qu'elle couvre entières (le
férié ne retire donc rien, déjà vrai), un concours toute semaine qu'il
touche.

**Relevé (base réelle, simulation sans écriture).** MP : 25 → 23 semaines de
colle (concours du 23 nov. et du 1ᵉʳ mars) ; MPSI : 34 → 32 (1ᵉʳ mars,
21 juin — le dernier bloc disparaît). Les périodes publiées, les séances
intégrées et les calendriers ne changent qu'au prochain *Publier* des
niveaux, puis des classes, puis des emplois du temps.

**Relevé (29 sept., après les Publier de Sadik).** Les sept classes : périodes
recalculées (6 blocs en MP, 8 en MPSI) ; 437 colles par classe de MP, 576 par
classe de MPSI ; aucune en vacances, concentration ni concours blanc ; chaque
calendrier de classe porte exactement les séances de la base (0 manquant, 0
périmé). Restent chez Sadik : MPSI4 a 323 séances de cours contre 737 pour
les autres MPSI ; deux créneaux « à définir » par classe de MP.

## 29 sept. 2026 — lot 6, avant d'écrire

**Contradiction — le lot 6 précède la barre du LMS de 0.20.1.** Il prévoyait
une entrée *Mes colles* dans une barre qui s'organise désormais en *Mes
cours*, *Espaces communs*, *Activités*. Et un `tutor` sans affectation (un
colleur extérieur) n'y reçoit rien : « sans cours ».

**Question → réponse (Sadik).**
- *Mes colles* a **sa section « Colles »**, sous *Mes cours* : pour le
  colleur, sa semaine, ses groupes, ses planches (puis l'évaluation, les
  rapports) ; pour l'élève, ses colles à venir. Visible dès qu'on a une
  colle dans l'année, même sans cours. (Écarté : l'entrée dans *Activités*,
  qui ne porte que les cohortes des professeurs.)
- **Un dossier par colleur** dans le compte `lms`, comme un professeur :
  tout colleur de l'année reçoit `professeurs/<colleur>` ; les planches
  déposées vont dans `Colles/<classe>/<semaine>`, privées au colleur (et à
  `admin`), et survivent à son départ. (Écartés : un espace commun des
  colles, où chacun verrait les planches des autres ; le Files personnel,
  qui partirait avec le compte.)

## 29 sept. 2026 — lot 6, l'aperçu

**Chemin écarté — l'aperçu en PDF dans un cadre.** Les navigateurs de
téléphone n'affichent pas un PDF dans un `iframe` (rien, ou un
téléchargement). L'aperçu est donc une image SVG. Typst refuse d'écrire
plusieurs images sur la sortie standard (« cannot export multiple images to
stdout ») : l'aperçu se compose sur **une seule page aussi haute que le
contenu** (`feuille(continu: true)`). Le PDF paginé reste celui qu'on
télécharge.

**Contradiction — une formule fautive ne se refuse pas.** Le plan attend
qu'« une formule que la conversion ne sait pas rendre se voie à la saisie ».
mitex 0.2.7 ne refuse pas `$\frac{1}{$` : il compose ce qu'il peut. La faute
se voit donc dans l'image, pas comme un refus. Un refus de Typst, lui, se
montre au-dessus de l'aperçu, en une ligne.

**Contradiction — le mode fichier n'est pas encore composé.** Le plan veut
la planche composée autour d'un PDF ou d'une image déposés (le bandeau, puis
le fichier). Composer un fichier demande de le passer à Typst, qui ne lit
une image que sur disque, alors que `composer` ne passe que par des tubes.
Reste au lot 6.

**Contradiction — la planche est celle d'un élève (Sadik).** Le plan
n'avait jamais dit pour qui se fait une planche, et le lot 6 l'avait posée
par colle, une pour le groupe. Or les élèves d'une colle passent en même
temps, dans la même salle, la parole en alternance : ils ne traitent pas le
même sujet. La planche est donc par créneau, semaine **et élève** (0072) ;
le programme reste celui de la colle, dans `colles_programmes`, écrit une
fois. Les trois planches d'essai sont allées au premier élève de leur
groupe. 0073, destructive, retirera `colles_planches.programme` et rendra
`eleve_id` obligatoire, seule, après la bascule.

## 29 sept. 2026 — lot 6, la planche en mode fichier

**Contradiction — Typst ne lit une image que sur disque.** `composer` passe
tout par des tubes. Un PDF ou une image déposés ne s'y glissent pas : ni
littéral d'octets (quatre fois la taille du fichier en source), ni base64
(Typst ne sait pas le décoder). Le fichier va donc dans un dossier propre à
l'appel (`mkdtemp`, 0600), racine du document (`--root`), effacé quoi
qu'il arrive. La source, elle, reste dans le tube.

**Chemin écarté — `pdfjs-dist` en paquet externe du serveur.** Il fallait le
nombre de pages du PDF, que Typst ne donne pas. Déclaré dans
`serverExternalPackages`, pdf.js cassait la construction : la visionneuse
PDF mobile de Files importe son worker côté client (« ESM packages need to
be imported »). Il se charge à l'exécution (`webpackIgnore`), ses deux
fichiers tracés dans l'image. Et hors navigateur, il emprunte `DOMMatrix` à
`@napi-rs/canvas`, absent de l'image : une classe vide suffit à compter.

## 29 sept. 2026 — lot 7, l'évaluation

**Questions à Sadik, pour la recette** — le plan n'en disait rien ; tranché
ainsi en attendant, pour ne pas arrêter le lot :
- **Quand l'évaluation s'ouvre** : au début de la colle, à l'heure murale du
  centre. Avant, les fiches se lisent, « À venir », sans saisie.
- **Entière ou absente** : toutes les rubriques, ou l'absence. Une fiche à
  moitié remplie bloque l'enregistrement et se marque dans les onglets.
- **La finesse d'une note** : au centième (4,25 ; 1,75), bornée par le
  maximum de la rubrique. La virgule se tape comme le point.
- **Une matière sans grille** : l'absence et les observations seules, sans
  note.

## 29 sept. 2026 — le lot 5, déjà fait ailleurs

**Contradiction — le lot 5 est fait, sous l'étiquette de 0.14.** Le lien
« interroge » n'a pas de nature propre : 0.14 (lot 3, migration 0061) l'a
posé comme l'animation d'une cohorte. Un colleur anime la série de son
colloscope ; `rbac_cohortes` lui ouvre la fiche des élèves et la feuille
d'appel de ses colles, et l'emploi du temps « mes séances » s'ouvre à qui
anime sans enseigner. Colleur et professeur restent un même rôle, `tutor`
(Sadik) : seule la portée diffère, par le lien — enseigner une classe, ou
animer une cohorte.

## 29 sept. 2026 — lot 9, le devoir « Colles »

**Chemin écarté — reconnaître le devoir « Colles » à son intitulé.** Le plan
dit « un devoir intitulé Colles » ; un intitulé se corrige, se traduit, se
tape avec une faute, et le calcul d'une moyenne ne peut pas en dépendre. Le
devoir se déclare tiré des colles (`devoirs.source`, 0076), d'une case dans
*Saisie* — refusée sur un devoir déjà noté.

**Question à Sadik, pour la recette.** Un élève sans colle notée sur le
trimestre (absent à toutes, ou groupe jamais évalué) n'a pas de note au
devoir « Colles » : la grille porte un trou, comme une copie non saisie, et
le conseil refuse de clore sur un trou. Faut-il le laisser ainsi (le trou
dit qu'il manque une évaluation), ou le traiter comme une absence déclarée ?

**Contradiction — admin@ ne crée plus de compte staff ni superStaff.**
`x:Account/set` refuse les rôles `m` et `n` à `admin@mpstar.ma` : « You are
not authorized to grant permissions: jmapCalendarEventCopy, … and 10
more ». Les rôles de la maison portent des permissions de calendrier
qu'admin@ ne détient pas lui-même. La case « Notes : moyenne des colles »
n'a donc pas été éprouvée à l'écran par un compte jetable (le calcul l'a
été, sur la base réelle) ; et le lot 10 demande un compte de chaque rôle.

**Correction de l'entrée précédente (Sadik).** admin@ n'a pas « perdu » le
droit de créer un compte staff : il ne l'a jamais eu, par décision (0.02 :
admin@ administre Stalwart sur mail.mpstar.ma, sisadmin@ est l'admin
applicatif ; la séparation tient par ce qu'admin@ ne peut pas accorder).
Les comptes jetables staff et superStaff se créent par sisadmin@ — vérifié :
il crée `m` et `n`. La case « Notes : moyenne des colles » est éprouvée par
un staff jetable ainsi créé, sur téléphone et poste.

**Contradiction trouvée en chemin — l'inscription dans *Administration*.**
Elle inscrivait des candidats (statut non transmis, et refusé par la
route), et une personne d'administration partait en élève faute de fonction
écrite : seuls deux scripts d'exploitation écrivaient `parametres.fonctions`.
Corrigé hors lot (commits `fix(sis)`) : la carte porte la fonction ; la
direction se nomme par l'administrateur applicatif seul (Sadik). Un
superStaff peut aussi créer un superStaff *dans Stalwart* : la règle est
tenue par l'application.

**Correction (même soirée) — l'entrée précédente se trompait deux fois.**
*Administration* transmettait bien son statut (`grille.tsx`) : c'est la
route qui le refusait (`statut_inconnu`) — l'inscription échouait, elle ne
créait pas de candidat. Et le champ « Fonction » posé dans la carte a été
retiré le soir même : sur proposition de Sadik, le rôle se lit au statut,
donc à l'écran d'inscription (*Enseignants* → tutor, même sans affectation ;
*Administration* → staff ; *Direction*, écran nouveau → superStaff, inscrit
par l'administrateur applicatif seul). 0077 ouvre le statut `direction` ;
0078 y a repris Najia BAKAL, Hamza MOUHTAJ et Halima RAHMANI (inscrite
entre-temps, compte `superStaff` déjà posé) et retiré `parametres.fonctions`.

## 30 sept. 2026 — la recette tranche l'évaluation

**Question → réponse (Sadik)**, sur les questions du lot 7 et du lot 9 :
- **Ouverture et fermeture** : l'évaluation s'ouvre au début du créneau ;
  elle est **close par décision du colleur**, une fois le rapport complété,
  dans un délai qui ne dépasse pas 24 h.
- **L'absence entre dans *Absences* du SIS** et y reçoit le traitement
  adéquat dans la notation.
- **Les notes vont par quarts de point** (2 ; 2,25 ; 2,5 ; 2,75) — rien en
  dehors.
- **« Matière sans grille »** : question non comprise — c'était le cas d'une
  matière de colle dont la direction n'a pas posé les rubriques.
- **Un élève sans aucune note de colle au conseil** est « presque exclu » ;
  sinon, c'est à la direction de lui affecter une note, éventuellement nulle.

**Contradiction — la case « Absent » de l'évaluation refait l'erreur de
0.04.** Elle écrivait une absence hors du sous-système des absences :
invisible aux justifications, au bilan, aux parents — c'est ce qui avait
fait retirer la case de la saisie des DS (0.04, § 4.2). L'absence d'une
colle devient l'**appel de sa séance**, comme celle d'un DS ; l'évaluation la
lit, elle ne l'écrit plus à part. La règle 5 des DS vaut : une absence n'est
pas un zéro, elle sort de la moyenne, et l'assiduité a sa colonne.

**Tranché sans question.** Le délai de 24 h court depuis la **fin** du
créneau : c'est l'heure où le colleur peut commencer son rapport. Passé ce
délai, l'évaluation se ferme d'elle-même, rapport complet ou non.

**Question → réponse (Sadik, en cours d'exécution).** « Les séances de colle
sortent donc d'*Absences* du prof. Les absences sont déclarées dans
l'évaluation. » — La liste des séances à appeler de l'écran *Absences*
n'offre plus les colles ni les simulations ; leur appel se fait dans le
carrousel d'évaluation, qui l'écrit dans le même sous-système (la même route
d'appel) : l'absence s'y justifie et s'y compte comme les autres. Les
rappels d'appel oublié ne visaient déjà que cours, TD et TP.

## 30 sept. 2026 — lot 10, la recette (la part de l'agent)

**Question → réponse (Sadik).** « Fais ta part du lot 10. On saute l'autre
part. » La part sautée : les gestes sur une vraie colle — évaluer et clore,
envoyer un rapport et le voir arriver, imprimer les planches du groupe, lire
la note sur la fiche, à l'écran *Colles* et au devoir « Colles ».

**La part de l'agent** : un compte jetable de chaque rôle, créé par
`sisadmin@` (élève, professeur, colleur extérieur, staff, superStaff), sur
téléphone et sur poste, contre les vraies routes et les vrais écrans, sans
réponse simulée. Mesuré : chaque route du colleur (planches, aperçu,
énoncés, planches du groupe, évaluations, clôture, rapports) et de la
direction répond 404 à qui n'est pas concerné ; l'écran *Colles* s'ouvre au
staff et à la direction ; aucun écran ne plante ni ne déborde.

**Contradiction trouvée, corrigée — l'écran *Colles* s'ouvrait à l'élève**,
par `notes/consulter` qu'il détient pour ses notes : un droit à lui (0081).

**Contradiction trouvée, corrigée — un refus d'accès masquait la
navigation.** « Votre compte n'a pas accès au LMS » s'affichait en plein
écran, sans rail ni barre d'onglets : le staff restait pris au téléphone.
Refus et panne se disent désormais dans la coque, au LMS comme au SIS.

**Limite de la recette.** Un compte jetable n'a pas de fiche : un professeur
ou un colleur jetable se résout en élève (constat du 26 sept.). Les vues
nourries de données — la colle d'un colleur, les colles d'un élève — n'ont
été éprouvées qu'avec des réponses simulées, aux lots, et sur la base réelle
en transaction annulée.
