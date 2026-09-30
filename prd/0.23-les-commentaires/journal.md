# Journal — 0.23, les commentaires

## 30 sept. 2026 — le plan lu

**Question → réponse (Sadik)**, sur les cinq points du plan (§ 9) :
1. « Si un élève ne peut pas commenter une publication, il ne restera que
   son auteur pour la commenter. Il doit avoir le droit de commenter : poser
   des questions, signaler des coquilles. »
2. « Le draft parle seulement des cohortes exclusivement réservées aux
   profs. Aucun élève n'y voit les publications. »
3. « Un prof n'a aucun contact direct avec la saisie des notes, la
   réclamation va aux staff. Si un élève contacte directement un correcteur
   et que sa note change, le prof reporte au staff. »
4. « La réclamation est close par le staff une fois une réponse apportée. »
5. « Le staff n'a pas accès au LMS, donc il ne peut modérer que dans le SIS
   (les réclamations). Le superStaff est un spectateur pur dans le LMS. Dans
   le LMS, seul le créateur d'une publication ou d'une cohorte en possède la
   modération. »

Restent ouverts : le délai de réclamation ; qui répond d'une réclamation de
colle.

**Question → réponse (Sadik)**, sur les deux points restés ouverts :
« La réclamation doit être tranchée avant le conseil de classe. Toutes les
réclamations s'adressent au staff, y compris les colles. »

## 30 sept. 2026 — dev maison ou dépendance, et l'état du système

**Chemin écarté — une dépendance pour les commentaires** (Sadik a posé la
question). Il faudrait qu'elle lise les droits de nos objets (le partage
d'une publication, la portée d'une note, le colleur d'une colle), porte un
état et une échéance (la réclamation, le conseil), garde les données chez
nous (décision 2) et reconnaisse nos comptes (Stalwart). Les moteurs
auto-hébergés (Remark42, Isso, Comentario) sont faits pour un blog : un fil
par page, public, leurs propres comptes — ni droit par fil, ni fil privé, ni
état. Les services hébergés (Liveblocks, Velt, les commentaires de Tiptap)
sortent les données ; Giscus et Utterances exigent un compte GitHub. Le
courrier de Stalwart comme support perd l'état, l'objet et le blocage du
conseil. Le cœur est maison : deux tables et une fonction qui réutilise nos
règles de lecture.

**Chemin écarté — une bibliothèque Markdown** (`react-markdown`,
`markdown-it`) pour afficher un commentaire : rien ne rend du Markdown côté
navigateur aujourd'hui, et un commentaire n'a ni titre ni liste. Le texte,
ses retours à la ligne, ses liens et ses formules (KaTeX, déjà posé)
suffisent.

**Contradiction — il n'y a ni groupe ni boîte de la scolarité.** Le plan
envoie les avis de réclamation « à la scolarité » ; aucun groupe Stalwart
ne la réunit (seuls `profs` et `direction` existent). Les avis partent en
copie cachée aux comptes du staff, relus à chaque envoi.

## 30 sept. 2026 — le rendu du Markdown

**Contradiction — les lots écartaient le Markdown, le plan le demande.**
Les lots du 30 sept. réduisaient un commentaire au texte, aux liens et aux
formules ; le plan (§ 4) dit « Markdown, formules comprises ». Le plan fait
foi. Sadik demande en outre que les mathématiques y soient dites
explicitement : elles le sont (plan § 4, lots § 1.4.1). L'écart d'une
bibliothèque Markdown tient toujours, pour une autre raison : le parseur des
planches (`markdownEnTiptap`) lit déjà la grammaire, formules comprises, et
KaTeX est posé pour le courrier.

## 30 sept. 2026 — lot 1

**Chemin écarté — l'heure d'un message par le `now()` de la base.** Au
`DEFAULT now()` de `fils_messages.ecrit_le`, deux messages écrits dans une
même transaction ont la même heure : `now()` est celle du début de la
transaction. L'épreuve en transaction annulée l'a montré — « personne n'a
écrit après lui » ne se décidait plus, et une correction passait après une
réponse. L'heure se prend dans `ecrire()`, au geste ; le défaut de la
colonne reste, pour qui insérerait à la main.

**Contradiction — la feuille KaTeX sous vitest.** `texte.tsx` importe
`katex/dist/katex.min.css`, comme l'éditeur du courrier ; Vite la passe à
PostCSS, dont la configuration du dépôt ne se charge pas sous vitest. Le
test du rendu mocke la feuille ; le composant la garde.

## 30 sept. 2026 — lot 2

**Contradiction — le droit « commenter » existait déjà.** Les lots faisaient
écrire quiconque lit la publication. Or une activité porte, depuis 0.20.1,
un droit de ses membres et de ses animateurs : `lire`, `commenter`,
`editer` — « commenter (à venir) ». En base : les 76 cohortes officielles à
`lire` (leur nature les fait naître ainsi), la seule activité de professeur
à `commenter`.

**Question → réponse (Sadik)** : « Le droit décide » — `commenter` ou
`editer` écrit, `lire` lit le fil sans y écrire ; les cohortes officielles
passent à `commenter` (migration 0083), pour que les élèves commentent
partout par défaut, et le créateur garde la main pour fermer.

**Contradiction — le créateur d'une cohorte officielle est la direction.**
« Le créateur de l'activité modère » aurait fait modérer le superStaff,
spectateur dans le LMS. Seule l'activité d'un professeur donne un créateur
qui modère.

**Contradiction — le navigateur ne connaît pas encore le fuseau du Maroc.**
Recette du lot 2 : un commentaire écrit à 20 h 47 (Casablanca, GMT depuis
le 20 sept.) s'affiche 20:47 ; la publication de la même minute, 21:47.
Le fil reçoit l'heure murale calculée au serveur (Node, tz 2026c) ;
`instantAffiche` et `jourAffiche` (`lib/lms/affichage.ts`) la calculent
dans le navigateur, et Chromium 147 applique encore UTC+1. Tout écran du
LMS qui formate un instant côté client — la publication, le cours, la
classe — a une heure d'avance chez qui n'a pas un navigateur à jour. Hors
de ce chantier ; signalé à Sadik.

## 30 sept. 2026 — lot 3

**Contradiction — une présence et une note ne gardent pas leur identifiant.**
Les lots faisaient viser à la réclamation la ligne de `presences` ou de
`notes`. Or l'appel efface et réécrit les présences de la séance, la saisie
efface et réécrit la note : l'identifiant change à chaque geste, et la
réclamation perdrait son objet. Elle vise la **séance** d'une absence et le
**devoir** d'une note ; l'élève est sur le fil.

**Contradiction — aucune note n'est encore saisie** (40 devoirs, 0 note).
Une réclamation de note vise donc un devoir **de la classe de l'élève**
(`periodes_classes`), qu'il ait sa note ou non : « je n'ai pas de note » se
réclame aussi. L'épreuve a d'abord laissé passer un devoir d'une autre
classe ; la jointure sur la classe le refuse.

**Contradiction — la fiche de l'élève ne montrait aucune note.** Recette
du lot 3 : pas une puce sur *Ma fiche*, note posée. `/api/sis/moi` lisait
la grille à la portée de l'élève (`soi`), et la grille ne retient un devoir
qu'à la portée `classe`. Défaut de 0.12, invisible faute de note saisie ;
corrigé à part (`fix(sis): Ma fiche montre ses notes à l'élève`).

**Contradiction — la recette a écrit à la scolarité réelle.** Le montage
marquait la scolarité comme déjà avisée sur les deux réclamations qu'il
ouvrait, pour que personne du centre ne reçoive rien. Mais au poste, la
réclamation de note était déjà close (au téléphone) : le message de
l'élève en a ouvert une troisième, que rien ne couvrait, et un avis est
parti à idbarka.achraf@ (« Réclamation — Mathématiques · DS Maths — MPSI »,
de recette-rec-eleve@). Dit à Sadik. Une recette qui écrit en ouvre
d'autres qu'elle n'a pas prévues : elle doit tenir les avis coupés pour
tout fil, pas pour ceux qu'elle a montés.

**Question → réponse (Sadik)** : la clôture suivant la réponse dans l'heure
ne part pas en avis (un par fil et par heure) ; faut-il l'envoyer toujours ?
« L'élève voit la clôture de sa réclamation (une fois traitée). » Il la lit
sur sa fiche, close, le fil fermé : la cadence reste telle quelle.
