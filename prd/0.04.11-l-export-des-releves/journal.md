# 0.04.11 — journal

## 17 nov. 2026

**Chemin écarté — `exceljs`.** Le plus téléchargé (28,7 M/semaine), mais sans
version stable depuis oct. 2023, 21,8 Mo et neuf dépendances (`archiver`,
`tmp`, `uuid`…) : déjà écarté pour la lecture en 0.13 pour son poids.

**Chemin écarté — `xlsx` (SheetJS).** Figé à 0.18.5 sur npm, ses correctifs
ne sont distribués que par le CDN de SheetJS (déjà écarté en 0.13) ; l'écriture
des styles est réservée à la version payante.

**Chemin écarté — `xlsx-js-style`.** Une branche de SheetJS ; dernière version
en mai 2022.

**Relevé — l'essai de `write-excel-file` attend l'accord.** L'écriture d'un
classeur d'essai hors du dépôt a été refusée par le garde d'exécution : le
paquet n'est pas encore adopté. La lecture statique du paquet est faite
(§ 2 du plan) ; l'essai est le lot 1, une fois la dépendance acceptée.

**Question → réponse (Sadik, 17 nov.) — la dépendance.** « Ok pour
write-excel-file. Tu peux l'installer et faire les tests avant son
intégration. » Posée : `write-excel-file` 4.1.1 ; le verrou ne gagne que
lui, `fflate` 0.8.3 reste partagé.

**Relevé — l'épreuve** (`lib/__tests__/write-excel-file.test.ts`). Un relevé
de 90 élèves écrit au serveur puis relu par `read-excel-file` : deux feuilles,
valeurs et nombres intacts ; en-tête fusionné (`A1:A2`, `B1:C1`), volets figés
(une colonne, deux lignes), format `0.00` au styles, feuille arabe de droite
à gauche.

**Contradiction — « MP* » ne peut pas nommer une feuille.** Excel interdit
`[]/\:*?` dans un nom de feuille, et la bibliothèque le refuse. L'export
nommera la feuille de MP* autrement (le colloscope du centre écrivait
« MPETOILE ») : à trancher au lot 2.

**Question → réponse (Sadik, 17 nov.) — le nom de la feuille de MP*.**
« MPETOILE. » `nomDeFeuille` l'écrit ainsi, ôte ce qu'Excel refuse, coupe à
31 signes et numérote les doublons.

**Relevé — le lot 2 éprouvé sur les notes du centre.** *Par matière*, MP :
24 feuilles, 49 Ko, 0,2 s ; *Par élève*, 7 classes : 37 Ko, 1,5 s — relus,
valeurs intactes. Essais déposés dans `~/releve/essais-export/` (hors dépôt).

**Relevé — le calcul de *Par matière* sorti de sa route.** L'onglet et
l'export lisent les grilles par `grillesDuReleve` (`releve-par-matiere.ts`) :
un seul calcul, pas deux chiffres.

**Question → réponse (Sadik, 17 nov.) — que devient le fichier exporté.**
« Un menu de sauvegarde : *Télécharger* (le disque local, selon le
navigateur) ; *Enregistrer dans Fichiers*, en choisissant où ; *Ouvrir dans
OnlyOffice* (enregistré dans Fichiers d'abord). L'export ne se fait que sur le
contenu filtré, et un nom explicite est proposé :
`<type>_<classe>_<matière>_<trimestre>_<année>` ; une partie disparaît si
l'export concerne plusieurs classes, matières ou trimestres. » —
`MenuDExport` (`components/sis/menu-d-export.tsx`), commun aux deux relevés ;
le nom (`nom-d-export.ts`) se calcule à la route, de ce qu'elle exporte
vraiment ; l'année est le premier millésime de l'année scolaire (2026). Le
filtre par nom de *Par élève* entre dans l'export.

**Relevé — le choix du dossier.** Aucune fenêtre de *Fichiers* ne choisissait
un dossier (le sélecteur existant choisit des fichiers) : la fenêtre
d'enregistrement parcourt les dossiers de son propre espace. Un nom déjà pris
reçoit un numéro (`getUniqueName`, rendu public dans `file-store.ts` plutôt
que recopié une troisième fois). L'enregistrement se fait du navigateur, au
nom de qui exporte — le socle n'écrit pas dans ses fichiers.

**Question → réponse (Sadik, 17 nov.) — aligner avant d'exporter.**
« *Relevés de colles* doit aussi permettre d'exporter. Mais avant il doit
s'aligner avec la présentation de *Relevés de l'écrit / Par matière*. Les
deux doivent présenter les classes comme *Par élève* (boutons cliquables
pour ajouter à la sélection) ; les matières peuvent rester dans une liste
déroulante, avec des cases pour en cumuler plusieurs. » — `ChoixDesClasses`
et `ChoixDesMatieres` (`choix-des-releves.tsx`), communs aux trois vues ;
la sélection vit dans l'adresse (`classes`, `matieres`) et se partage d'un
onglet à l'autre. Sans classe cochée, la première, comme *Par élève*.
*Relevés de colles* montre un tableau par classe et matière retenues.

**Relevé — les calculs sortis de leurs écrans.** *Relevés de colles* lit
`relevesDeColles` (`releve-de-colles.ts`, sorti de sa route) et
`tableauDeColles` (`tableau-de-colles.ts`, sorti de l'écran) ; l'export les
lit aussi. Essai sur MP*, maths et physique, T1 :
`colles_mpetoile_t1_2026.xlsx`, deux feuilles, 0,4 s, relu intact.
