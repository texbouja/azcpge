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

## Lot 1 — la mesure (close, 23 oct.)

Relevé au journal ; plan § 4 repris. Les scripts sont dans `scripts/az/`
(`tipe-*.ts`, dépôt local) ; les variables du coffre se chargent une à une
(le fichier ne se source pas : une valeur y porte des espaces), et
`SIS_DATABASE_URL` vise `sis-db` par son adresse sur `sis_default`.
`STALWART_INTERNE=https://mail.mpstar.ma` depuis la machine.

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
