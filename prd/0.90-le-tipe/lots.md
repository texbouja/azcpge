# 0.90 — Les lots, pour qui reprend

Le plan fait foi ; ce fichier dit où poser la main. Lire d'abord le plan,
puis le journal (surtout le 23 oct., lot 1).

## Règles du dépôt à garder en tête

- Doc de la version posée → serveur posé (`stalwart-cli describe`,
  `/jmap/session`) → code, dans cet ordre (`AGENTS.md`).
- Jetables : créer, éprouver, détruire **par identifiant**, recompter.
- Migration additive d'abord, bascule ensuite, jamais ensemble.
- Heures murales ; aucun fuseau dans le code.
- Écrans : des intitulés et des boutons, aucune prose ; vérifiés sur
  téléphone ; prose à 72 caractères.
- Un commit par étape ; lignes de fin `Chantier: 0.90`, `Lot:`, `Reste:`.
- Rien du coffre dans ce dossier.

## Lot 1 — la mesure (à reprendre)

**Avant tout** : détruire les restes du premier passage (journal, 23 oct.,
« Restes à détruire ») et recompter les comptes.

**Déjà mesuré en 0.21** (journal 0.21, ne pas refaire) : entrée d'un élève
dans le compte `lms` par une porte posée avant lui (mesure 15) ; droits
vérifiés nœud par nœud dans un compte acquis ; un dossier partagé l'est
avec son sous-arbre ; écriture « à l'aveugle » de quiconque atteint le
compte (M.4b) ; reprendre un partage exige `mayRead`, `mayShare`,
`mayRename` (R, S) ; le titulaire doit figurer dans chaque `shareWith`
qu'il modifie (M.2) ; créer un dossier partagé exige `mayShare` sur le
parent.

**À mesurer**, un dossier d'élève partagé {élève : écrire sans partager ;
encadrant A : lire ; direction : lire, partager, renommer} :

1. l'élève dépose, crée un sous-dossier, y dépose ;
2. A lit et télécharge, sous-dossier compris ; B (autre encadrant) non ;
3. l'élève ne partage ni son dossier ni une pièce ;
4. la direction reporte la lecture de A à B : A ne lit plus, B lit
   **aussitôt** (son jeton émis avant le report) ; l'élève écrit encore ;
5. l'élève retire une pièce ; B et la direction ne retirent rien ;
6. l'élève détruit son dossier (permis, plan § 9.11) ; `sisadmin@` le
   repose sous le même nom, avec les trois partages : l'élève y dépose,
   A y lit ;
7. la direction **par son groupe** `direction@`, et non nommément.

**Ce qui a cloché au premier passage** : les principaux devinés d'après
`shareWith` (un lecteur ne lit pas le partage du nœud qu'il reçoit) ; un
script hors du dépôt ne trouve pas les modules du dépôt. Le classifieur a
refusé deux gestes : les rendre à Sadik, sans contourner.

**Sortie** : le relevé au journal (Contradiction pour chaque écart), le
§ 4 du plan confirmé ou repris.

## Lots 2 à 10 — où poser la main

| lot | lire d'abord |
| --- | --- |
| 2 base | `db/migrations/` (dernière : 0138) ; `0010` (`seances`, `periodes`), `0056`, `0063` (contrainte `seances_type_valide` à étendre), `0059` (cohortes, pour la forme), `0001` (`affectations`) ; `db/schema` |
| 3 échéances | `lib/sis/natures.ts` (`NATURES_DE_PERIODE`, `descendEnSeances`, `MOT_DE_LA_NATURE`, `cleDeLaNature`) ; `lib/sis/colloscope-niveaux.ts` (périodes posées par niveau, publiées dans l'Agenda) ; `lib/sis/poussee-calendrier.ts` |
| 4 encadrement | `lib/sis/cohortes-en-base.ts` et l'écran des cohortes (modale : classes, élèves filtrés par nom, à reprendre) ; `lib/sis/rbac.ts` |
| 5 séance | `NATURES_DE_REGLE` ; `components/sis/modale-regle.tsx` ; `lib/taches-dues/appel.ts` (le responsable d'une séance : `COALESCE(remplacant_id, affectation)`) ; `lib/sis/absences.ts` |
| 6 « encadre » | `db/migrations/0061` (`rbac_cohortes`, étendue `cohorte`) ; `lib/sis/cohortes-portee.ts`, `lib/sis/portee.ts` |
| 7 pièces | `lib/lms/arborescence.ts` (`poserLArborescence`, `nomDuDossier`) ; `lib/lms/fichiers.ts` (`ECRITURE`, `LECTURE`, `creer`, `modifier`) ; `lib/sis/quota.ts` ; 0.13.4 (joindre depuis Files) |
| 8 fiche | `lib/sis/classe-fiches.ts` ; plan 0.11 § 2 (la carte prévoit le TIPE) |
| 9 à-côtés | `lib/sis/trace.ts` (0.18) ; 0.17 ; `scripts/demo-poser.ts` (0.16.1) ; 0.04.2 |
| 10 recette | *Voir comme* (0.16) ; comptes `demo.*` |
