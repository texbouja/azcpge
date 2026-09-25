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
