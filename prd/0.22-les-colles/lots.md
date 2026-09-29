# 0.22 — Les colles : exécution des lots

Ce fichier est écrit **pour le modèle qui exécute** un lot sans avoir suivi
la conversation. `plan.md` dit *quoi* et *pourquoi*, pour Sadik ; ce
fichier dit *où* et *comment*, dans ce dépôt. En cas de désaccord, **le plan
fait foi** : on s'arrête, on consigne une Contradiction au journal, on pose
la question à Sadik.

Relevés du 26 sept. 2026, contre le dépôt à `65ea32cd`. Un chemin cité ici a
pu bouger : on le vérifie avant de s'y fier.

---

## A. Avant tout lot — lire, dans cet ordre

| fichier | ce qu'on y prend |
| --- | --- |
| `AGENTS.md` | **toutes** les règles de travail : commits, journal, bascule, `deploy`, tmux, responsive, écran sans commentaire, heures murales, migrations, versions de Stalwart |
| `FOUNDATIONS.md` | les arbitrages ; surtout la décision 8 (l'administration administre, elle ne lit pas ; on agit au nom de qui agit) et la 9 (un départ ferme la connexion, pas les données) |
| `prd/README.md` | ce que contiennent `draft.md`, `plan.md`, `journal.md`, et leurs deux registres d'écriture |
| `prd/0.22-les-colles/plan.md` | le métier du chantier |
| `prd/0.22-les-colles/journal.md` | **tout**, en entier : les réponses de Sadik, les mesures, les chemins écartés |
| `typst/LISEZMOI.md` | lots 6 et 8 : la chaîne Typst, ses trois étages, l'ajout d'un paquet |
| le coffre | où vivent les secrets ; **ne jamais afficher une valeur** |

## B. Règles du dépôt, rappelées

Elles sont écrites ailleurs ; ce rappel ne les remplace pas.

1. **La documentation avant le code.** Pour Stalwart, Typst ou une
   bibliothèque, on lit d'abord la documentation *de la version posée*
   (`AGENTS.md`, § Versions), puis on interroge le serveur posé
   (`stalwart-cli describe <Objet>`), et le code ne fait que confirmer. Pas
   d'essai-erreur contre la production.
2. **Un commit par étape**, en français, Conventional Commits, le corps dit
   pourquoi. Le bloc de fin est le **dernier paragraphe**, sans ligne vide
   dedans :
   ```
   Chantier: 0.22
   Lot: <n> — <nom du lot>
   Reste: <ce qui manque, ou `rien` quand le lot est clos>
   Co-Authored-By: <le modèle qui exécute>
   ```
   Vérifier : `git log -1 --format=%B | git interpret-trailers --parse`.
   Le hook `pre-commit` lance le lint sur tout le dépôt : un commit peut
   échouer en silence si la sortie est masquée — relire `git log -1`.
3. **Le journal** (`journal.md`, ajout seul, daté) ne porte que : une
   Question à Sadik et sa réponse, une Contradiction plan/réalité, un chemin
   écarté. En résumé technique, quelques lignes. Jamais l'avancement.
4. **Mettre en ligne = `scripts/bascule.sh`**, sous `deploy`, en tmux
   détaché :
   ```sh
   sudo -u deploy -- bash -lc 'cd /opt/azcpge && tmux new-session -d -s bascule "scripts/bascule.sh 2>&1 | tee /tmp/bascule.log"'
   tail -5 /tmp/bascule.log     # « bascule terminée » attendu
   ```
   Toute commande `docker` passe par `sudo -u deploy -- docker …`. Aucun
   `sudo` vers `root` : ce qui l'exige se prépare en commandes pour Sadik.
5. **Migrations** : un fichier `db/migrations/00NN-<phrase>.sql`, numéro
   suivant (dernier : `0050-le-code-d-inscription.sql`), en-tête qui dit le
   chantier, le lot et pourquoi ; **additive** (`IF NOT EXISTS`). Jamais
   dans le même passage qu'une bascule : on bascule le code qui tolère les
   deux formes, **puis** on migre :
   ```sh
   IP=$(sudo -u deploy -- docker inspect -f '{{(index .NetworkSettings.Networks "sis_default").IPAddress}}' sis-db)
   set -a; . le coffre; set +a
   export SIS_DATABASE_URL="postgres://$POSTGRES_USER:$POSTGRES_PASSWORD@$IP:5432/$POSTGRES_DB"
   node scripts/migrer-sis.mjs              # dit ce qu'il ferait
   node scripts/migrer-sis.mjs --appliquer  # sauvegarde, verrou, applique
   ```
   Éprouver d'abord le SQL dans une transaction annulée (`BEGIN … ROLLBACK`)
   sur la base réelle (précédent : journal 0.20, 24 sept.).
6. **Droits** : un écran se déclare dans `rbac_ecrans` (rôle, écran,
   action, accès), par migration (patron : `0047-le-socle-lms.sql`,
   `INSERT INTO rbac_ecrans`). Ce qu'un lien à une classe ouvre se déclare
   dans `rbac_liens` (`lib/sis/liens.ts`). Une route commence par
   `exigerEcran(request, '<ecran>', '<action>')` (`lib/sis/garde.ts`) ; la
   portée ne se lit **jamais** dans la requête (`lib/sis/portee.ts`).
   Hors de portée, la route répond 404.
7. **Heures** : une heure de colle est une **heure murale** (`heureMurale`,
   `db/schema/colonnes.ts`). Aucun fuseau dans le code ; les fonctions
   d'horloge prennent le fuseau du centre en argument (`lib/sis/horloge.ts`).
8. **L'écran ne commente pas.** Menus, intitulés, boutons ; l'explication
   dans un `title` d'une ligne ; les données comme données. Pas de phrase
   narrative. Référence visuelle : les écrans Bulwark.
9. **Traductions** : `locales/fr/common.json` et `locales/en/common.json`
   sont en **CRLF**. Les modifier en préservant les fins de ligne (Python :
   `open(p, newline='')`). Test : `npm run test:translations`.
10. **Une colonne de contenu stocke ce que l'auteur a écrit** : le Markdown
    d'une planche reste du Markdown ; le Typst se génère à la composition,
    il ne se stocke pas.
11. **Épreuves en ligne** : comptes jetables préfixés (`epreuve-022-*`),
    créés par l'API Stalwart avec le mot de passe d'administration de Stalwart
    (le coffre), **détruits à la fin** même en cas
    d'échec (`try/finally`), puis l'annuaire **recompté** (292 le 25 sept.).
    Forme : JMAP sur `https://mail.mpstar.ma/jmap/` en Basic
    `admin@mpstar.ma` ; compte admin = `primaryAccounts["urn:stalwart:jmap"]`
    de `/jmap/session` ; créer par `x:Account/set` `create`
    (`@type: User`, `name`, `domainId`, `credentials`, `roles` : rôle
    `tutor` = id `h`, élève = `g` — **relire** par `x:Role/query` avant),
    détruire par `x:Account/set` `destroy`, recompter par `x:Account/query`.
    Les mots de passe jetables se tirent au hasard et ne s'écrivent nulle
    part. Ne jamais se servir du mot de passe d'un compte personnel.
12. **Livré = vu sur téléphone et sur poste.** Playwright est dans
    `node_modules/playwright` ; profil téléphone `devices['iPhone 13']`,
    poste 1400 × 900. Mesurer l'absence de débord horizontal.
13. **Pas de signalement amont** : un défaut d'une brique extérieure se
    consigne au journal et se contourne ; on ne le signale pas et on ne le
    propose pas.
14. **Gates** : `npm run typecheck && npm run lint`, et les tests touchés
    (`npx vitest run <fichiers>`) avant chaque commit.

## C. Ce qui existe déjà, et sert

| besoin | où |
| --- | --- |
| thèmes et écrans du SIS | `components/sis/nomenclature.tsx` (`THEMES`, `ECRANS`, un `EcranSis` par écran) ; aiguillage dans `components/sis/sis-app.tsx` ; libellés `sis.theme_*`, `sis.ecran_*` |
| tests du rail SIS | `components/sis/__tests__/sis-contrat-du-rail.test.ts`, `sis-permaliens.test.ts` |
| une route SIS type | `app/api/sis/baremes/route.ts` et `[id]/route.ts` |
| import de fichier | `lib/import/lecture.ts` (`DeclarationImport`), `declarations.ts` (`IMPORT_ELEVES`…), `classeur.ts` (feuilles actives d'un XLSX), `personnes.ts` ; route `app/api/sis/import/[action]/route.ts` |
| le colloscope réel | `~/Colloscope.xlsx` (lecture seule) ; structure au journal, 25 sept. |
| périodes de l'Agenda | `db/schema/temps.ts` (`periodes`, `periodes_classes`) ; natures `lib/sis/natures.ts` (`NATURES_DE_PERIODE`) ; écran `components/sis/agenda.tsx`, `modale-periode.tsx` |
| poussée au Calendrier | `lib/sis/poussee-calendrier.ts`, `lib/sis/calendrier.ts` — **dans le calendrier du groupe de la classe**, au nom de qui agit |
| liens et portée | `lib/sis/liens.ts` (`NatureDeLien`, `Etendue`), `lib/sis/portee.ts`, table `rbac_liens` |
| moyennes et suivi | `lib/sis/moyennes.ts`, `moyennes-en-base.ts`, `lib/sis/suivi.ts` ; écran `components/sis/moyennes.tsx` ; fiche `components/sis/fiche.tsx` (bloc des notes) |
| devoirs (DS) | `lib/sis/devoir.ts`, `devoir-en-base.ts`, écran `components/sis/devoirs.tsx` |
| LMS | `components/lms/lms-app.tsx` (portées `cours`/`espace`/`partages`), `lms-sidebar.tsx`, `lib/lms/acces.ts` (`acteurDe`), `lib/lms/fichiers.ts` |
| éditeur riche + formules | `components/email/rich-text-editor.tsx` (tiptap, `@tiptap/extension-mathematics`, `katex`) |
| composition | `lib/sis/typst.ts` (`composer(source)` → PDF), `lib/sis/typst-valeur.ts` (échapper une valeur), `lib/sis/bulletin.ts` (un document de 2ᵉ étage), paquet `@local/azcpge` (`bandeau`, `voix`) |
| paquets Typst | `scripts/paquets-typst.mjs`, `typst/paquets/verrou.json` ; `cmarker:0.1.10`, `mitex:0.2.7` déjà recopiés |
| courrier au nom de qui agit | `lib/sis/courrier.ts` (`expedierCourrier`) — **sans pièce jointe** aujourd'hui |

---

## Lot 1 — les paquets Typst *(clos)*

Livré (`44abaeab`, `7ca72062`). Voir `typst/LISEZMOI.md`.

## Lot 2 — Réglages *(clos)*

Livré (`b878189f`, `8296bceb`, `cc0daa29`). Grille de l'année posée
(cinq matières, sur 20), écriture vue par Sadik sous `superStaff`.

**Se montre** : dans les Réglages du site (menu de l'utilisateur), un groupe
**SIS** à la racine, après *Courrier*, en trois onglets : *Le centre*
(`/settings/sis_centre`, le fuseau), *Absences* (`/settings/sis_absences`, le
délai), *Barèmes* (`/settings/sis_baremes`) — *Coefficients des matières* et
*Grille des colles*, où la direction pose, par matière de colle, des
rubriques (libellé, maximum). Chaque section se tait pour qui sa route
refuse (404) ; l'onglet *Barèmes* ne se montre qu'à qui a `baremes` ou
`grille_colles` dans sa session SIS. L'ancien `/settings/sis` mène à
*Le centre*.

1. **Les onglets.** `components/settings/settings-app.tsx` : groupe `sis`
   (`tabGroupOrder`), onglets `sis_centre`, `sis_absences`, `sis_baremes` ;
   `LEGACY_TAB_MAP.sis`. Recherche : `lib/settings-search.ts`. Contenu :
   `components/settings/sis-settings.tsx` (`SisCentreSettings`,
   `SisAbsencesSettings`, `SisBaremesSettings`, ce dernier rendant
   `<Baremes />` et `<GrilleColles />` de `components/sis/`). `BAREMES`
   quitte `ECRANS` et `THEMES` : ni écran ni section dans la barre du SIS.
   Tests : `sis-permaliens.test.ts`.
2. **Les données.** Migration : table `grille_colles` — `id`, `annee`
   (l'année scolaire, comme ailleurs), `matiere_id` → `matieres`, `rang`
   (ordre d'affichage), `libelle`, `maximum` (numérique > 0) ; unique
   (`annee`, `matiere_id`, `libelle`). La note d'une colle est la **somme**
   des rubriques : **aucune colonne de total**. Schéma Drizzle dans
   `db/schema/` (fichier `colles.ts`, exporté par `index.ts`).
3. **Les droits.** `rbac_ecrans` : écran `grille_colles`, actions
   `consulter` (lecture : `superStaff`, `staff`, `tutor`) et `modifier`
   (écriture : `superStaff`). Le `tutor` lit la grille (il note avec).
   Vérifier dans la base réelle les rôles qui ont `baremes` aujourd'hui, et
   ne pas les changer.
4. **La route** `app/api/sis/grille-colles/route.ts` : `GET` (grille de
   l'année courante, par matière), `PUT` (remplace la grille d'une matière
   en une transaction ; tracer par `tracer()`). Matières proposées : celles
   de la table `matieres`.
5. **L'écran** `components/sis/grille-colles.tsx` : une carte par matière,
   ses rubriques éditables en place, le total des maxima affiché comme une
   donnée. Patron d'édition : `components/sis/baremes.tsx`.
6. **Vérifier** : tests (rail, route : droits et 404 hors rôle), typecheck,
   lint ; bascule, **puis** migration ; écran vu sur téléphone et poste
   (un compte `superStaff` ne peut pas être créé jetable — journal 0.13.2 :
   `admin@` ne peut accorder ni `staff` ni `superStaff` ; demander à Sadik
   de regarder, et le dire).

## Lot 3 — le colloscope *(clos)*

Livré (`356cdbf8`, `cc83d964`, `56011a73`, `1a1bdac8`). Colloscopes 2026-2027
importés pour les sept classes MP et MPSI, depuis les classeurs reconstitués
(journal, 26 sept.).

**Se montre** : dans *Le temps*, un écran *Colloscope* ; l'import du classeur
de l'année ; par classe, la table (lignes × semaines du cycle, créneaux de
chaque ligne) et ses groupes avec leurs élèves.

**Déjà livré** (`75a616a0`) : le groupe de colle est un champ de
l'inscription (`inscriptions.groupe_colle`, migration 0052), posé pour les
175 élèves de MP et MPSI (journal, 26 sept.). Pas de table de groupes.

1. **Lire d'abord** le journal (26 sept., « les colloscopes de l'année
   lus ») : un bloc par classe ; chaque ligne = `G…` × N colonnes (10 en MP,
   8 en MPSI), puis des blocs de créneaux `Matière | Nom Colleur | Jour |
   [Classe |] Horaire | Salle`, deux ou trois par ligne ; `A DEF` = non
   fixé. **La source est le classeur Excel** (Sadik), pas le PDF — les
   classeurs restent à recevoir dans `~/colloscopes/`.
2. **Les données** (migration, additive) :
   - `colloscopes` — une ligne par classe et par année (`classe_id`,
     `annee`, `importe_le`, `importe_par`) ;
   - `colles_lignes` — (`colloscope_id`, `rang`) ;
   - `colles_rotation` — (`ligne_id`, `colonne` 1…N, `groupe` : le nom tel
     que l'inscription le porte, conformé par `lib/sis/groupe-colle.ts`) ;
   - `colles_creneaux` — (`ligne_id`, `position`, `matiere_id`,
     `colleur_id` → `personnes` **nullable**, `jour` 1–7 nullable, `debut`
     heure murale `HH:MM` nullable — la colle dure une heure —, `salle`
     texte nullable). Nul = `A DEF`. **La rotation n'est pas recopiée sur
     chaque créneau** : elle appartient à la ligne ;
   - `colles_colleurs_noms` — (`nom_ecrit` normalisé **sans civilité**,
     `personne_id`) : la correspondance retenue d'un import à l'autre.
3. **L'import.** Une déclaration et une route propres
   (`app/api/sis/colloscope/import/route.ts`), `classeur.ts` pour les
   feuilles actives. Règles :
   - classe : la colonne `Classe` du créneau quand elle existe, sinon le
     titre du bloc (`MP 1`, `MPSI 2`) ; rapprochée du nom en base (`MP1`,
     `MPSI2`), à confirmer sinon ;
   - colleur : normaliser (casse, accents, civilité `M.`/`MME`/`MME.`/`M,`,
     espace manquant `M.HRITINE`), proposer le compte dont le nom correspond,
     **confirmer une fois**, retenir. Confirmé par Sadik (26 sept.) :
     `HMAIRO` → HMAIROU Abdellatif, `TIGHOUART` → TIGHIOUART Aicha ;
   - matière : `Mathématiques`, `Physique`, `Chimie`, `Français`, `Anglais`,
     `Traduction et Culture Arabe` (→ `culture_arabe_et_traduction`) ;
   - horaire `12h00` → `12:00` ; `A DEF` → nul ;
   - un groupe de la rotation qu'aucun élève de la classe ne porte : carte en
     erreur ;
   - un ré-import **remplace** le colloscope de la classe (lignes, rotation,
     créneaux) et **garde** rattrapages et évaluations.
4. **Droits** : écran `colloscope`, `consulter` (`superStaff`, `staff`),
   `ecrire` (écriture : `superStaff`, `staff`).
5. **Tests** : lecture d'un classeur factice de la forme réelle, sans données
   nominatives ; normalisation des colleurs ; ré-import qui garde les
   rattrapages.

## Lot 3.1 — corriger, intégrer, publier *(clos)*

En ligne (`e08c417e` … `6c65ab49`, migration 0056 passée le 27 sept.) ; les
périodes par niveau (3.1 bis) remplacent la fenêtre posée à la main. Clos le
29 sept. : Sadik a publié niveaux, classes et emplois du temps sous son
compte ; relevé — base et calendriers des sept classes identiques (séances,
colles), aucune colle en vacances, concentration ni concours blanc (journal).

Inséré le 27 sept. (journal) : l'écran du lot 3 est en lecture seule, toute
correction repasse par l'import, et rien ne mène le colloscope aux emplois du
temps. **La colle est une séance** (AGENTS.md, corrigé) : elle descend dans
l'emploi du temps de sa classe comme une période intégrée.

**Se montre** : dans *Colloscope*, un bouton d'édition par ligne, une modale
(rotation, créneaux) ; en bas de la table d'une classe, **Intégrer** et
**Publier**, avec leur état ; dans l'emploi du temps, les colles de la
classe, colleur et groupe nommés ; après le *Publier* de l'emploi du temps,
au Calendrier de la classe.

1. **Les données** (migration `0056`, additive, passée **avant** la
   bascule) :
   - `seances` : `colleur_id` → `personnes`, `groupe_colle` (le nom du
     groupe, **distinct de `groupe_id`**, qui est le groupe de TP que la
     feuille d'appel filtre), `creneau_colle_id` → `colles_creneaux`
     `ON DELETE SET NULL` (un ré-import remplace les créneaux) ; nature
     `colle` admise par `seances_type_valide` ; `seances_origine` admet
     `type = 'colle'` ;
   - `colloscopes` : `modifie_le` (import, correction), `integre_le`,
     `publie_le`, `publie_par`.
   `natures.ts` : `colle` devient une nature de séance, **sans** qu'une
   période `colle` (le rattrapage) descende pour autant.
2. **Corriger une ligne** : `PUT /api/sis/colloscope/lignes/[id]` — la
   rotation (un groupe porté par la classe par colonne) et les créneaux
   (matière, colleur, jour, début, salle ; nul = `A DEF` ; ajout, retrait).
   Les identifiants des créneaux gardés ne changent pas. Pose `modifie_le`
   et **dépublie** la classe (journal, 27 sept.). N'écrit rien dans
   l'emploi du temps. Droits : `colloscope`/`ecrire`.
3. **Intégrer** : `PUT /api/sis/colloscope/[classeId]` `{ integrer }`.
   Calcul **pur et testé** (`lib/sis/colles-seances.ts`) : fenêtre
   `colloscope` de la classe et vacances (Agenda) → `semainesDeColle` →
   une séance par créneau placé (jour **et** début connus) et par semaine,
   `a_lieu` seulement (`etatDeLaColle`), une heure, groupe = la colonne de
   la semaine dans la rotation. **Rapprochement** avec les séances `colle`
   déjà posées pour la classe et l'année, clé (`debut`, `matiere_id`,
   `groupe_colle`) : même clé → corrigée **en place** (colleur, salle,
   créneau ; l'identifiant reste, la poussée au Calendrier n'a rien à
   refaire) ; absente du calcul → retirée, sauf appel fait (conservée,
   détachée, comme `retirerLesSeances`) ; nouvelle → posée. Sans fenêtre :
   refus nommé. `{ integrer: false }` retire les séances non appelées.
   Pose `integre_le`.
4. **L'emploi du temps lit la colle** : `app/api/sis/edt/route.ts` — pour
   une séance `colle`, le professeur est le **colleur** (pas l'affecté de
   la matière), et « mes séances » d'un professeur comprend celles qu'il
   colle ; la case porte le groupe de colle. La poussée
   (`calendriers/[classeId]`) nomme matière, groupe et colleur.
5. **L'appel** : la feuille d'une séance `colle` porte les élèves de la
   classe dont l'inscription a ce `groupe_colle`. **Le colleur l'atteint
   au lot 5** (lien « interroge ») : jusque-là, la portée par classe l'en
   tient hors s'il n'enseigne pas la classe ; le staff la tient.
6. **Publier** : `PUT /api/sis/colloscope/[classeId]/publication`
   `{ publier }`, sur le patron de `periodes/[id]/colle` : exige un
   colloscope intégré ; **l'avis part d'abord** (`expedierCourrier`, au nom
   du staff : colleurs de la classe en destinataires, élèves des groupes en
   copie cachée), `publie_le` ensuite. Dépublier : sans avis.
7. **L'écran** : bouton d'édition par ligne (`Pencil`, `title`), modale
   sur le patron de `modale-periode.tsx` ; en pied de table, Intégrer
   (état : non intégré, intégré, modifié depuis) et Publier / Dépublier ;
   le refus se lit sous les boutons. Téléphone et poste.
8. **Tests** : calcul des séances (vacances, `A DEF`, jour férié, rotation
   modulo) ; rapprochement (corrigée en place, retirée, conservée si appel) ;
   route de ligne (droits, groupe inconnu → 400). Gates, bascule, écran vu.

### 3.1 bis — les périodes de colle, par niveau (27 sept., journal) *(clos)*

9. **Le calcul** (`lib/sis/colles-dates.ts`) : plusieurs fenêtres (les
   périodes `colloscope` de la classe), la rotation continue de l'une à
   l'autre ; retraits = vacances **et concentrations**. `periodesDeColle`
   (pur, testé) : des bornes et des retraits aux blocs de semaines.
10. **Les bornes** (migration `0057`, additive) : `colloscopes_bornes`
    (`annee`, `niveau`, `debut_le`, `fin_le`). `PUT
    /api/sis/colloscope/niveaux/[niveau]` les garde, sans rien écrire dans
    l'Agenda.
11. **Publier un niveau** : `POST …/niveaux/[niveau]/publication` —
    remplace les périodes `colloscope` des classes du niveau par les blocs
    calculés ; si celles en place diffèrent, refus `periodes_retouchees`
    tant que `confirmer` n'est pas vrai. Aucun courrier.
12. **L'écran** : au-dessus des classes, une ligne par niveau (du, au,
    Publier, périodes et semaines comme données) ; publiées, les périodes
    s'y corrigent (du, au) par la route de l'Agenda (`PATCH
    /api/sis/periodes/[id]`).
13. **Publier une classe intègre d'abord**, puis prévient.

### 3.1 ter — « Ma semaine » (27 sept., journal) *(clos)*

14. **Droits** (migration `0058`) : écran `ma_semaine`, `consulter`,
    `tutor`.
15. **Le calcul, pur et testé** (`lib/sis/ma-semaine.ts`) : séances et
    événements de l'Agenda → sept jours, interventions triées par heure ;
    un événement descendu en séance ne se compte pas deux fois.
16. **La route** `GET /api/sis/ma-semaine?du=<lundi>` (défaut : la semaine
    du jour du centre) : les séances de la personne (affectation hors
    colle, remplacement, colleur), puis dans l'Agenda les DS de ses
    (classe, matière), les conseils de ses classes, ses rattrapages publiés.
17. **L'écran** : *Le temps* › *Ma semaine*, en tête ; semaine précédente
    et suivante ; un bloc par jour, une ligne par intervention (heures,
    nature, matière, classe, groupe, salle). Téléphone et poste.

## Lot 4 — les dates *(clos)*

Livré (`4bb660ff`, `e78f6d3e`, `41df6850`, `6bb81587`, `1deac6bd`, et le
calcul étendu au lot 3.1). Le Calendrier du colleur : rien au-delà de celui
de la classe (Sadik, 27 sept.).

**Se montre** : une période *Colloscope* dans l'Agenda, attachée à des
classes ; dans *Colloscope*, les colles datées de la semaine choisie, et
celles qui tombent un jour de vacances ; l'événement *Colle* (rattrapage) de
l'Agenda, publié par le staff ; les colles dans le Calendrier.

1. **Deux natures de période** (`lib/sis/natures.ts`) :
   - `colloscope` — la fenêtre des colles d'une classe ; comme `trimestre`,
     elle **n'engendre aucune séance** (lire `NATURE_QUI_N_ENCADRE_QUE` et
     tous ses usages, qui supposent une seule nature) ;
   - `colle` — le rattrapage. Le test « `colle` n'est pas une nature »
     (`sis-natures`) tombe : décision de Sadik, 26 sept.
   Vérifier tous les `switch` et listes sur les natures (migration de la
   contrainte `periodes.type`).
2. **Le calcul, pur et testé** (`lib/sis/colles-dates.ts`) : entrée = la
   fenêtre de la classe, ses vacances (`periodes` de type `vacance`
   attachées à la classe), le nombre de colonnes ; sortie = pour chaque
   semaine de colle (lundi), la colonne. **L'Agenda fait foi.** Règles :
   - une semaine est **retirée** quand des vacances en couvrent tous les
     jours ouvrés (lundi à samedi) ; sinon elle compte ;
   - colonne 1 à la première semaine ; **modulo N** ensuite ; des vacances
     ne remettent rien à zéro ;
   - une colle dont le jour tombe dans des vacances (un jour férié posé en
     vacances d'un jour) **n'a pas lieu** : elle se montre au staff comme à
     rattraper.
   Aucune date n'utilise le fuseau de la machine (règle B.7). **Témoin** :
   les semaines listées dans les PDF de Sadik (journal, 26 sept.) — les
   écarts avec l'Agenda sont connus et tranchés pour l'Agenda.
3. **Le rattrapage** — un événement `colle` de l'Agenda : une classe (via
   `periodes_classes`, une seule) et **un ou plusieurs groupes de colle**
   (`periodes_groupes_colle` : `periode_id`, `groupe`) ; la matière
   (`periodes.matiere_id`) ; un jour (`debut_le` = `fin_le`) et ses heures ;
   le colleur et la salle (`colles_rattrapages` : `periode_id`, `colleur_id`,
   `salle`, `publie_le`). La modale de l'Agenda
   (`components/sis/modale-periode.tsx`) propose les groupes portés par les
   élèves de la classe choisie.
4. **Publier** — l'équivalent de la publication d'un DS
   (`app/api/sis/periodes/[id]/devoir/route.ts`, `lib/sis/devoir-en-base.ts`) :
   un acte depuis la carte de l'événement, qui exige classe, groupe(s),
   matière, colleur, jour et heure, et pose `publie_le`. Seuls les
   rattrapages publiés entrent dans le flux des colles. Publier **prévient**
   les élèves des groupes et le colleur par `expedierCourrier`, au nom du
   staff qui agit (décision 8). Dépublier les retire du flux.
   Droits : écriture `staff` et `superStaff` seuls.
5. **Le Calendrier — Contradiction à lever avant d'écrire.** Sadik veut
   les colles dans le calendrier **du colleur et de l'élève** (réponse 4).
   Or `lib/sis/poussee-calendrier.ts` pose comme règle qu'aucune poussée
   n'écrit dans un calendrier personnel (une copie par personne qui
   vieillit seule) et pousse dans celui **du groupe de la classe**. Un
   groupe de colle n'est pas un groupe Stalwart. Pistes à mesurer (doc de
   Stalwart 0.16.19 d'abord) : un événement par colle avec le colleur et les
   élèves en **participants** (la planification iTIP le dépose chez eux, un
   seul original) ; ou un calendrier « Colles » par classe partagé au groupe
   de la classe. **Consigner la Contradiction, mesurer, présenter à Sadik,
   attendre sa réponse.**

6. **Ce qui restait (27 sept., journal)** :
   - le Calendrier : tranché, rien au-delà du calendrier de la classe ;
   - `GET /api/sis/colloscope/[classeId]?du=<lundi>` : les colles datées de
     la semaine (calcul pur `collesDatees`, testé) et les colles de l'année
     à rattraper ; dans l'écran, une vue *Semaine* à côté de la table ;
   - le rattrapage publié pose une séance `colle` par groupe
     (`periode_id` = le rattrapage) ; dépublier, corriger, supprimer les
     retirent (`retirerLesSeances`).

## Lot 5 — le lien « interroge » *(clos, par 0.14)*

**Absorbé par 0.14, lot 3** — livré le 27 sept. (`18e9cfcf`) (les droits par cohorte : l'animateur d'une
cohorte *Colle* est le lien cherché). Ne s'exécute plus ici ; ce qui suit
reste comme cahier des charges.

**Se montre** : un colleur (y compris extérieur, sans aucune affectation)
ouvre la fiche des élèves de ses groupes, et **d'eux seuls** ; un
professeur de la classe continue de voir toute sa classe.

1. `NatureDeLien` (`lib/sis/liens.ts`) gagne `'interroge'`. Étendue : les
   élèves des groupes du colleur — ni `classe` ni `soi`. Ajouter une étendue
   (`'groupe'`) ou calculer la liste d'élèves ; **lire d'abord** comment
   `etendueSurLaClasse` et `portee.ts` sont consommés, et choisir la forme
   qui ne force aucun appelant existant à changer de sens.
2. `rbac_liens` : ce que `interroge` ouvre (la fiche en lecture, la grille
   des colles, l'écriture de **ses** évaluations) — par migration.
3. La portée d'un colleur vient du colloscope de l'année courante
   (`colles_creneaux.colleur_id` → groupes de sa rotation → élèves).
4. **Tests d'attaque** (patron : `lib/__tests__/sis-attaque.test.ts`) :
   un colleur ne lit pas un élève d'un autre groupe (404), ni en changeant
   un identifiant à la main.
5. Épreuve en ligne avec jetables : un `tutor` sans affectation, colleur
   d'un groupe de deux élèves jetables.

## Lot 6 — ma semaine et la planche

**Se montre** : dans le LMS, *Mes colles* — pour le colleur, ses colles de
la semaine, groupe et élèves, et pour chacune la planche ; pour l'élève,
ses colles à venir. La planche se compose et s'aperçoit.

1. **Entrée LMS** (journal, 29 sept.) : une **section « Colles »** sous *Mes
   cours*, entrée *Mes colles* ; une portée `{ genre: 'colles' }` dans
   `components/lms/types.ts` et `lms-app.tsx`. Visible pour qui a au moins une colle (colleur) ou un
   groupe (élève) dans l'année — **y compris un `tutor` sans cours** :
   vérifier `lib/lms/barre.ts` et `acteurDe` (`lib/lms/acces.ts`), qui ne
   donnent aujourd'hui rien à un professeur sans affectation.
2. **Les données** : `colles_planches` — (`creneau_id`, `semaine`,
   `mode` `fichier|riche|markdown`, `source` (le texte **tel qu'écrit** :
   JSON tiptap pour `riche`, Markdown brut pour `markdown`), `fichier`
   (référence d'un PDF/image déposé), `programme`, `auteur`, dates).
   Droits : écriture par le colleur du créneau seul.
3. **Les trois modes, au choix par planche** (plan § 5) :
   - *fichier* : dépôt depuis l'ordinateur ou Files, rangé dans
     `professeurs/<colleur>/Colles/<classe>/<semaine>` du compte `lms` ;
     **tout colleur de l'année reçoit son dossier**, extérieur compris
     (`lib/lms/arborescence.ts` : les colleurs des créneaux, en plus des
     affectations — journal, 29 sept.) ;
   - *riche* : l'éditeur de `rich-text-editor.tsx`, **extrait en un
     composant commun** plutôt que copié ;
   - *markdown* : **CodeMirror 6** (nouvelle dépendance ; `@codemirror/*`,
     chargé en `dynamic import` sur cet écran seul), coloration Markdown et
     `$…$`.
   - Passage *riche* → *markdown* : sans perte. Sens inverse : avertir.
4. **La composition** (`lib/sis/planche.ts`, 2ᵉ étage de la chaîne — voir
   `typst/LISEZMOI.md`) : squelette Typst = `@local/azcpge` (`bandeau` :
   Matière, Colleur, Créneau, Salle ; élèves) + énoncés :
   - *markdown* : `#cmarker.render(<source>, math: mitex, raw-typst: false)` —
     **`raw-typst: false` est obligatoire** (journal, 26 sept.) ; la source
     passée par `lib/sis/typst-valeur.ts`, jamais concaténée brute ;
   - *riche* : JSON tiptap → Markdown (nœuds de formule → `$…$` / `$$…$$`),
     puis comme ci-dessus ; convertisseur pur, testé ;
   - *fichier* : `#image(...)` pour une image ; un PDF se joint tel quel.
   Aucun `@preview` nouveau sans `scripts/paquets-typst.mjs`.
5. **L'aperçu** : route qui compose la planche et rend le PDF (ou une
   page PNG), appelée avec un délai après la frappe ; erreur de
   composition montrée comme une donnée (la ligne fautive), pas en prose.
6. **Vérifier** : conversion tiptap → Markdown (tests), composition des
   trois modes (tests qui appellent le vrai binaire, comme ceux du
   bulletin), écran sur téléphone et poste avec un colleur jetable.

## Lot 7 — l'évaluation

**Se montre** : pour une colle, un carrousel d'une fiche par élève du
groupe : une note par rubrique de la grille (lot 2), les observations,
« absent » ; la note affichée est la somme.

1. **Les données** : `colles_evaluations` — (`personne_id`, `creneau_id`
   ou date de la colle, `matiere_id`, `colleur_id`, `absent`,
   `observations`, `ecrite_le`) et `colles_evaluations_rubriques`
   (`evaluation_id`, `rubrique_id` → `grille_colles`, `points`). **Aucune
   note totale stockée.** L'évaluation appartient à l'élève et à une date :
   elle survit à un ré-import (lot 3).
2. **Droits** : lien `interroge`, écriture sur **ses** créneaux ;
   rubriques bornées par `maximum` côté serveur.
3. **Le carrousel** : glisser sur téléphone, flèches au clavier sur poste ;
   enregistrement explicite (patron : le bouton Enregistrer de
   *Inscriptions*, `components/sis/grille.tsx` + `carte-personne.tsx`).
4. **Vérifier** : bornes, droits, somme ; téléphone et poste.

## Lot 8 — le rapport

**Se montre** : le colleur envoie à chaque élève son rapport — planche,
notes par rubrique, observations — en PDF, depuis son adresse `@mpstar.ma`
vers l'adresse interne de l'élève.

1. **Composition** : `lib/sis/rapport-de-colle.ts` (2ᵉ étage), mêmes
   primitives que la planche.
2. **Envoi** : `expedierCourrier` avec les credentials **du colleur**
   (décision 8). Il ne joint rien aujourd'hui : l'étendre (téléversement du
   PDF en blob, puis `attachments` dans `Email/set`) — **lire la RFC 8621
   et la forme déjà employée par le composeur** (`lib/jmap/client.ts`)
   avant d'écrire.
3. Trace de l'envoi (`tracer`) ; un rapport envoyé se marque sur
   l'évaluation.
4. **Le document du jour** (à remettre aux élèves) : même composition, sans
   évaluation.

## Lot 9 — la fiche et les moyennes

**Se montre** : sur la fiche d'un élève, une grille des colles à côté de
celle des DS (lue par l'élève, ses professeurs, ses colleurs, le staff) ;
dans *Scolarité*, un écran *Colles* ; le staff crée un devoir « Colles »
parmi les DS.

1. **La grille** : `lib/sis/suivi.ts` gagne les colles (par matière, les
   notes calculées, datées) ; `components/sis/fiche.tsx`, un bloc à côté de
   celui des notes — **et dans *Mes classes*** (`lib/sis/classe-fiches.ts`,
   `components/sis/classes.tsx`), une grille des colles comme celle des DS
   (Sadik, 27 sept.). La simulation de l'oral n'y entre pas (0.14, lot 6). Même chiffre partout : calculé une fois (règle du
   module `suivi.ts`).
2. **Qui lit** : lien `etudie` (soi), `enseigne` (la classe — réponse 5),
   `interroge` (ses élèves), staff (tous). Par `rbac_liens`.
3. **L'écran *Colles*** : même forme que `components/sis/moyennes.tsx`,
   source = évaluations de colle ; **les colles n'entrent pas au bulletin**
   (réponse 2).
4. **Le devoir « Colles »** : créé par le staff comme un DS
   (`lib/sis/devoir.ts`), coefficient propre ; sa note par élève = la
   moyenne de colles. **Recopiée ou liée** : à décider en lisant la règle
   des tuples gelés au bulletin (migration `0041`, `lib/sis/cloture.ts`) —
   consigner le choix au journal.

## Lot 10 — recette

Un compte de chaque rôle — élève, professeur de la classe, colleur
**extérieur** sans affectation, staff —, sur téléphone et sur poste, de
l'import au rapport reçu. Jetables détruits, annuaire recompté. Ce que les
jetables ne peuvent pas (`staff`, `superStaff`) se demande à Sadik.
Le relevé va au journal ; `Reste: rien` au dernier commit.
