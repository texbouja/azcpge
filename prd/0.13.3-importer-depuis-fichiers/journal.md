# 0.13.3 — Journal

## 2026-10-11

**Relevé.** Portes d'import (`type="file"` hors Files, courrier, réglages) :
`components/import/import-fichier.tsx` (`ImportFichier`, csv/xlsx — utilisé
par `sis/grille.tsx` et `sis/cohortes.tsx`), `sis/modale-import.tsx`
(`ModaleImport`, `accept` en prop — `sis/colloscope.tsx`, `.xlsx`),
`sis/saisie-des-notes.tsx` (son propre `<input>`, csv/xlsx),
`contacts/contact-import-dialog.tsx` (`.vcf`),
`calendar/ical-import-modal.tsx` (`.ics`). Hors champ (dépôts) :
`lms-formulaire`, `lms-banque`, `lms-planche`, `lms-cahier`, `lms-editeur`,
`scan/bouton-scanner`, `admin/_tabs/*`, `setup`.

**Relevé.** Tous les imports lisent le fichier **au poste** (`File` →
`arrayBuffer`) : un `File` construit depuis un blob de Files entre dans le
même chemin sans autre changement.

**Contradiction.** La lecture « tout ce que Files montre » existe
(`lib/lms/contenu.ts`, `lesFiles`, 0.32.9 : compte propre + comptes
partagés `filenode`, nœuds `compte:nœud`, `cheminDe`), mais elle prend un
`Acteur` du LMS (`exigerEcran('lms','consulter')`) et **crée `Contenu/`**
au passage. Les imports du SIS servent staff/superStaff, que le LMS ne
consulte pas (staff : `annoncer` seul, 0.34). Lot 1 : tronc neutre
(identifiants Stalwart seuls, sans effet de bord), repris par `lesFiles`.

**Question** (§ 5 du plan). Réponse de Sadik, même jour : les trois
propositions retenues — Contacts et Calendrier compris ; liste (récent en
tête, recherche), pas de navigation ; 20 Mo au plus.

**Contradiction.** Le plan (§ 1) nomme un écran *Import* de la rentrée :
`components/sis/import.tsx` n'existe plus, 0.13.2 l'a fondu dans `Grille`
(Inscriptions), qui passe par `ImportFichier`. Couvert par le lot 3 sans
autre pièce.
