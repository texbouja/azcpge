# 0.20.4 — journal

## 22 oct. 2026 — l'ouverture

**Contradiction — le partage et la règle de lecture.** `partageDe`
(`lib/lms/publications.ts`, l. 293) ajoute `direction@` à toute publication
visible ; `peutLire` (`lib/lms/acces.ts`) refuse à la direction les espaces
entre professeurs. Constaté sur « Proposition de DS » (`maths-mp`) : son
dossier est partagé en lecture au groupe `direction` (trois comptes), qui ne
la voit pas dans le LMS mais en lit les fichiers dans *Fichiers*. Ses
dossiers parents (`communs`, `maths-mp`, `DS`) ne sont ouverts qu'à
`maths-mp` : seul le dossier de la publication est en cause.

**Contradiction — 0.20 et le serveur.** 0.20, § 8 : « un DS commun à
plusieurs classes d'un niveau » se prépare dans un espace commun ; le
serveur (`POST /api/lms/publications`) laisse donc un espace viser les
classes de son niveau. Mais `peutLire` donne alors la publication aux
élèves et la refuse à la direction, et `publieeAuxEleves` l'ignore.

**Question → réponse (Sadik, le même jour).** Un espace commun n'a ni
classes ni « Prévenir les élèves » : la fenêtre les a hérités de *Mes
cours*, ils n'y ont pas de sens et peuvent être source d'accident. *Fichiers*
doit se conformer au plan tel que posé initialement.

**Chemin écarté — le relevé d'abord.** Le plan ouvrait sur le relevé ; il
compare les partages à la règle, et la règle du code était fausse. La règle
passe au lot 1, le relevé au lot 2.

## 22 oct. 2026 — lot 2, le relevé

Relevé en lecture sur `lms` (`scripts/lms-relever-les-partages.ts`) : 383
nœuds, 17 publications, 36 pièces. Chaque dossier de publication est
comparé au partage que pose la règle du lot 1 ; chaque pièce, au titulaire
et à l'écriture.

**Un seul écart** : « Proposition de DS » (`communs/maths-mp/DS`), lue par
`direction@`. Aucune pièce ne porte de lecteur. Le défaut était général dans
le code ; il n'avait encore touché qu'une publication, parce qu'il n'y a
qu'une publication d'espace.

**Les autres partages propres**, jugés un à un, sont voulus : les dossiers
des professeurs (eux seuls) et des espaces (leur groupe) ; `entrees/<groupe>`
(le groupe en lecture) ; *Programmes* et *Témoignages* (toutes les
promotions, `profs@`, `direction@`) ; `banques/<professeur>` (lui seul) ;
les dépôts de colles, `professeurs/<colleur>/Colles/<classe>/<semaine>/`,
lus par `direction@` — prévu par 0.22.9 (« la direction les lit déjà »).

## 22 oct. 2026 — la bascule, puis la reprise

**Tranché sans question.** La reprise attend la bascule : tant que le socle
en ligne pose l'ancienne règle, toute correction d'une publication y
remettrait `direction@`. Le relevé repose ensuite ce qu'il trouve
(`--reposer`), puis se recompte.

**Fait.** Bascule à 23 h 21, santé bonne. Relevé `--reposer` : un dossier
reposé (« Proposition de DS »), aucune pièce. Recompté : aucun écart. Le
dossier n'est plus ouvert qu'à son auteur, au groupe de l'espace et au
collègue nommé.

**Contradiction — le retour arrière.** La purge qui suit la bascule a
effacé `azcpge:prev` : il n'y a pas de retour arrière pour cette bascule,
contre `AGENTS.md` (« `azcpge:prev` vit 24 heures »). Hors de ce chantier ;
signalé à Sadik.

## 22 oct. 2026 — lot 5, le champ des droits

**Question → réponse (Sadik).** Le champ *Droits* n'acceptait qu'un nom :
une ligne par personne, et la complétion s'arrêtait dès qu'une adresse
était retenue (elle ignore une saisie qui porte `@`). Il doit se conduire
comme un filtre cumulable.

**Chemin écarté — reprendre le champ des destinataires du courrier.**
`RecipientChipInput` vit dans `email-composer.tsx`, tenu par l'état du
compositeur (glisser entre À/Cc/Cci, recherche serveur, contacts) : le
sortir coûterait plus qu'un champ à lui.
