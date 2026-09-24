# Journal — 0.13, l'import

## 24 sept. 2026 — ouverture

**Contradiction — le nom du dossier.** Créé `prd/0.13-import-csv.md/` :
l'extension en fait un nom de fichier. Renommé `prd/0.13-import-csv/`
(non suivi, rien à reprendre dans git).

**Contradiction — « toutes les actions d'import ».** Le draft demande de les
migrer toutes ; il n'y en a qu'une : la rentrée (`components/sis/import.tsx`,
`app/api/sis/import/route.ts`, `lib/sis/import-csv.ts`), en colonnes par
position (`[nom, prénom, , classe, mail]`), sans grille, CSV seul. L'écran
Candidats cité par le draft n'a pas d'import (plan § 8.2).

**Chemin écarté — `xlsx` (SheetJS) depuis npm.** `npm view xlsx` : 0.18.5,
publiée hors maintenance sur le registre ; les versions corrigées ne sont
distribuées que par le CDN de SheetJS. `exceljs` : 21,8 Mo décompressés,
neuf dépendances. Retenu à mesurer : `read-excel-file` 9.3.10 (MIT,
2026-08-10), dépendances `fflate` (déjà au lock), `saxen`, `worker-f`,
`unzipper-esm` ; export `./browser`.

## 24 sept. 2026 — réponses de Sadik

**Questions → réponses.** Les lignes en erreur se présentent en couleur et se
corrigent avant d'enregistrer ; import des candidats dans 0.13 (sans champ
d'identification ; rang au concours, seule trace du concours ; une classe
renseignée fait passer le candidat en élève) ; choix des feuilles d'un
classeur, parmi les actives seulement. Amendement : cartes pliables à
fenêtre d'édition (écran Élèves) comme seconde présentation, adoptable seule.

**Chemin écarté — la grille éditable.** Retenu : les cartes seules.
Téléphone (une grille de cinq champs éditables sur des dizaines de lignes n'y
tient pas), nombre de champs variable selon l'action, un seul composant.

## 24 sept. 2026 — lot 1, la mesure

Classeur : `~/Colloscope.xlsx` (Sadik), 140 Ko, 12 feuilles —
`state="hidden"` : MPETOILE1, MPETOILE2, MP1, MP2, Feuil1, AFF MP, All ;
`visible` : MPs-1, MPs-2, MP-1, MP-2, Eleves. `read-excel-file` 9.3.10
(installé hors dépôt, scratchpad) : 12 feuilles en 258 ms (Node) ; paquet
navigateur (`read-excel-file/browser`, esbuild) 54 777 o minifié,
17 152 o gzip.

**Contradiction — l'état des feuilles.** `parseSpreadsheetInfo.js` lit
`<sheet name sheetId r:id>` et ignore `state` ; `Sheet = { sheet, data }`.
Les feuilles masquées sortent comme les autres. Remède : lire
`xl/workbook.xml` par `fflate.unzipSync` et filtrer `state` ∈ {`hidden`,
`veryHidden`}.

**Contradiction — l'en-tête en première ligne.** `All` commence par un titre
(« CLASSES PRÉPARATOIRES… »), les MPETOILE* ont leur en-tête plus bas. La
ligne d'en-tête se cherche.

**Relevé — alias et dates.** `Eleves` : `CODE INSCRIPTION, NOM, PRENOM,
CLASSE, GROUPE DE COLLES, Emails` — `Emails` pour le champ MAIL de la
rentrée : un champ déclare ses alias. `AFF MP` : cellules de date rendues en
`Date` à minuit UTC (`2025-09-15T00:00:00.000Z`) — jour lu par composants UTC.

## 24 sept. 2026 — lots 2 à 4

**Relevé — le séparateur.** Un CSV exporté par un Excel en français sépare
par `;`. L'ancien découpage ne connaissait que `,`. Le séparateur se devine
sur la première ligne (`,` `;` tabulation), hors guillemets.

**Contradiction — la rentrée sans en-tête.** `lireImport` tolérait un
fichier sans ligne d'en-tête (colonnes par position). Le chemin commun
reconnaît les colonnes par leur nom : un fichier sans en-tête s'arrête, en
nommant les colonnes manquantes. Les fichiers en usage portent l'en-tête.

**Contradiction — la prose de l'écran d'import.** `sis.import_aide` (« Déposez
le fichier… Il est d'abord simulé : rien n'est écrit… ») racontait l'écran,
contre `AGENTS.md`. L'écran commun n'a qu'un bouton ; les formats sont dans
son infobulle. Les anciennes clés `sis.import_*` ne sont plus lues.

**Relevé — `fflate`.** Présent au lock comme dépendance indirecte (0.8.2),
déclaré en dépendance directe puisque le code l'importe (`^0.8.3`).

## 24 sept. 2026 — lot 5, la recette

**Relevé — sur les vraies données, sans écrire.** `Colloscope.xlsx` par le
chemin commun (`read-excel-file/node`, `feuillesActives`, `trouverEntete`,
`verifierPersonnes` contre la base en ligne) : 5 feuilles actives sur 12 ;
`Eleves` en rentrée et en candidats — en-tête ligne 1, `Emails` lu comme MAIL,
104 lignes, toutes `classe:classe_inconnue` (classes 2025 `MPs-1`, `MP-1`…),
6 `nom:adresse_deja_prise` ; `MPs-1` — arrêt, NOM et PRÉNOM manquants.

**Relevé — les droits en ligne.** Élève jetable `epreuve-li-eleve` :
`POST /api/sis/import/{rentree,candidats,inconnue}` → 404, 404, 404. Détruit ;
230 personnes, aucun `epreuve`.

**Contradiction — la recette à l'écran.** Importer demande `import:ecrire` ou
`inscriptions:ecrire` (`superStaff`, `admin`) ; `admin@` ne peut accorder
aucun des deux rôles à un compte jetable. Les cartes, le choix des feuilles
et l'enregistrement n'ont pas été vus en ligne, ni sur téléphone : à faire sur
un compte réel.

## 24 sept. 2026 — la mise à jour par import, le code d'inscription

**Question → réponse.** Sadik : un second import complète et corrige ; un
bouton ou deux, au choix. Retenu : un seul, chaque carte dit « nouvelle »,
« mise à jour » (avec l'écart champ par champ) ou « inchangée ». Règles
acceptées : cellule vide n'efface rien ; la classe ne se change pas par
import ; la personne se trouve par code, sinon adresse, sinon nom et prénom.

**Question → réponse.** Identifiant unique des élèves : le code
d'inscription du centre, non encore transmis, champ à prévoir. Dans Stalwart
s'il a un champ pour cela, sinon dans la base seule.
`stalwart-cli describe Account` (User) : `aliases, createdAt, credentials,
description, domainId, emailAddress, encryptionAtRest, locale,
memberGroupIds, memberTenantId, name, permissions, quotas, roles, timeZone,
usedDiskQuota` — aucun champ libre ; `description` porte « Prénom NOM ».
→ base du SIS, colonne de `personnes`, unique, facultative.

**Relevé.** `attributs_definitions` : adresse, date_naissance, moyenne_bac,
profession_mere, profession_pere, rang_admission, telephone — pas de code.
Le code se pose en colonne et non en attribut : il identifie, il ne décrit
pas.

**Contradiction — les homonymes à la connexion.** Sadik : `nom.prenom@` ne
distingue pas deux homonymes. Constat : `adresseProposee` n'est qu'une
proposition, le formulaire d'Inscriptions la laisse corriger à la main ;
l'import la refuse (`adresse_deja_prise`), et la mise à jour par import, telle
qu'écrite au § 10, aurait confondu l'homonyme avec la personne existante.
Plan § 10 repris : le code reconnaît, l'adresse connecte ; adresse
d'homonyme suffixée (`…2@`), proposée et modifiable ; sans code, geste
explicite sur la carte ; une adresse ne change jamais.

## 24 sept. 2026 — lot 6, la mise à jour par import

**Contradiction — la colonne `ADRESSE`.** Le plan nommait ainsi la colonne de
l'adresse du centre ; `attributs_definitions` a déjà `adresse` (« Adresse »,
postale). Colonne nommée `ADRESSE DU CENTRE` (alias `IDENTIFIANT`, `EMAIL DU
CENTRE`), clé `identifiant`.

**Relevé — migration avant bascule.** 0050 (`personnes.code_inscription`,
index unique partiel) passée avant la bascule : le code en ligne l'ignore, le
code nouveau la lit.

**Relevé — épreuve d'écriture sur la base réelle.** Classe jetable
`epreuve-lot6` et personnes `epreuve.*`, trois passes candidats : (1) deux
nouvelles, créées candidates, code posé ; (2) mise à jour mail/rang/classe —
statut passé à élève —, l'autre inchangée (cellules vides) ; (3) `EPR-1`
corrige le nom `EPREUV` sans toucher l'adresse, `EPR-2` derrière la même
adresse → homonyme, `epreuve.zeta2@`. Tout détruit ; 230 personnes.

**Relevé — l'ancien motif.** `adresse_deja_prise` ne sort plus de l'import :
une adresse prise désigne désormais la personne à mettre à jour.

## 24 sept. 2026 — amendement : les champs dans la carte

**Question → réponse.** Sadik doute du bouton d'édition et de la fenêtre
pour la saisie : les champs s'éditent dans la carte. Accepté ; amendement de
0.13 (lot 7), préalable à 0.13.1. Vérification à la sortie d'un champ ;
Enregistrer reste le seul geste qui écrit.

**Chemin écarté — la fenêtre d'édition d'une ligne.** Un geste pour ouvrir,
un pour valider, par ligne : trente élèves, soixante gestes pour trente
notes. Retirée au lot 7.

## 24 sept. 2026 — les codes d'inscription posés par la mise à jour

`~/codes_eleves.xlsx` (Sadik) : 4 feuilles actives — `MPSI ` (espace final),
`MP`, `ECS2`, `ECS1` ; en-tête `ID INSCRIPTION` (MPSI, MP) ou `CODE
INSCRIPTION` (ECS, en 2e ligne sous une ligne vide) ; codes
`INS-CPGEA000xxxxx/2026`.

**Contradiction — l'en-tête `ID INSCRIPTION`.** Hors des alias du champ CODE :
ajoutés `ID INSCRIPTION` et `ID` (ce dernier sert aussi 0.13.1).

**Relevé — la mise à jour, en vrai.** Chemin commun, déclaration rentrée,
contre la base : 194 lignes → 192 `maj` (code seul), 2 `nouvelle`. Écrites :
les 192 seulement (script, `ecrirePersonnes` sur les lignes dont le seul
changement est le code) — aucune personne créée. Avant : 0 code en base ;
après : 192, tous distincts. Relecture du même fichier : 192 `inchangee`
reconnues par le code, non plus par le nom. Retour arrière :
`code_inscription = NULL` sur la liste gardée en scratchpad
(`codes-poses.txt`).

**Relevé — deux lignes laissées à Sadik.** `KHOYA Wissal` (MP1) : la base a
`KHOUYA Wissal`, MP1 — faute de frappe d'un côté ou de l'autre ; son code
n'est pas posé. `SAADI Nazih` (MPSI 2) : absent de la base.

## 24 sept. 2026 — lot 7, les champs dans la carte

**Relevé.** `CarteImport` (`components/import/carte-import.tsx`) porte la
carte commune : champs éditables en place, liste fermée pour les champs à
options, champs figés, forme compacte (une ligne) pour les cartes à peu de
champs. `ImportFichier` s'en sert ; `EditeurLigne` et son bouton retirés.
Revérification à la sortie d'un champ, et seulement s'il a changé.
